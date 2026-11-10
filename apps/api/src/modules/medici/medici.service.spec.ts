import { ConflictException, NotFoundException } from '@nestjs/common';
import { DataSource, type SelectQueryBuilder } from 'typeorm';
import { StatusProgramare } from '@vetcare/shared';
import { mockTransactions } from '../../../test/transaction-mock';
import { Medic } from './medic.entity';
import { MediciService } from './medici.service';
import { QueryMediciDto } from './dto/query-medici.dto';
import { Utilizator } from '../utilizatori/utilizator.entity';
import { Programare } from '../programari/programare.entity';

describe('MediciService', () => {
  let dataSource: DataSource;
  let service: MediciService;
  const doctor = () =>
    Object.assign(new Medic(), {
      id: 8,
      nume: 'Popescu',
      prenume: 'Ana',
      specializare: null,
      telefon: null,
      email: null,
      activ: true,
      creatLa: new Date(),
    });

  beforeEach(() => {
    dataSource = new DataSource({ type: 'postgres' });
    mockTransactions(dataSource);
    const repository = dataSource.getRepository(Medic);
    jest.spyOn(repository, 'findOne').mockResolvedValue(doctor());
    jest.spyOn(repository, 'findOneBy').mockResolvedValue(doctor());
    jest.spyOn(repository, 'create').mockImplementation((dto) => Object.assign(new Medic(), dto));
    jest.spyOn(repository, 'save').mockResolvedValue(doctor());
    const accounts = dataSource.getRepository(Utilizator);
    jest.spyOn(accounts, 'existsBy').mockResolvedValue(true);
    jest.spyOn(accounts, 'update').mockResolvedValue({ affected: 1, raw: [], generatedMaps: [] });
    jest.spyOn(dataSource.getRepository(Programare), 'existsBy').mockResolvedValue(false);
    service = new MediciService(repository, dataSource);
  });
  afterEach(() => jest.restoreAllMocks());

  it('BR-04: dezactivează medicul și contul fără ștergere fizică, în aceeași tranzacție', async () => {
    const result = await service.update(8, { activ: false });
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(dataSource.getRepository(Medic).findOne).toHaveBeenCalledWith({
      where: { id: 8 },
      lock: { mode: 'pessimistic_write' },
    });
    expect(dataSource.getRepository(Medic).save).toHaveBeenCalledWith(
      expect.objectContaining({ id: 8, activ: false }),
    );
    expect(dataSource.getRepository(Utilizator).update).toHaveBeenCalledWith(
      { medicId: 8 },
      { activ: false },
    );
    expect(result.areCont).toBe(true);
  });

  it('BR-05: refuză dezactivarea pentru programări viitoare programata înaintea oricărei scrieri', async () => {
    jest.spyOn(dataSource.getRepository(Programare), 'existsBy').mockResolvedValue(true);
    await expect(service.update(8, { activ: false })).rejects.toThrow(
      new ConflictException('Există programări viitoare. Anulați-le înainte de dezactivare.'),
    );
    expect(dataSource.getRepository(Programare).existsBy).toHaveBeenCalledWith({
      medicId: 8,
      status: StatusProgramare.PROGRAMATA,
      dataOra: expect.objectContaining({ _type: 'moreThan', _value: expect.any(Date) }),
    });
    expect(dataSource.getRepository(Medic).save).not.toHaveBeenCalled();
    expect(dataSource.getRepository(Utilizator).update).not.toHaveBeenCalled();
  });

  it('BR-05: editarea și reactivarea nu verifică programările și nu reactivează contul', async () => {
    await service.update(8, { activ: true, specializare: 'Chirurgie' });
    expect(dataSource.getRepository(Programare).existsBy).not.toHaveBeenCalled();
    expect(dataSource.getRepository(Utilizator).update).not.toHaveBeenCalled();
  });

  it('expune doar câmpurile MedicDto și areCont inclusiv pentru un cont inactiv', async () => {
    expect(await service.findOne(8)).toEqual({
      id: 8,
      nume: 'Popescu',
      prenume: 'Ana',
      specializare: null,
      telefon: null,
      email: null,
      activ: true,
      areCont: true,
    });
    const result = await service.create({ nume: 'Popescu', prenume: 'Ana' });
    expect(result.areCont).toBe(false);
    expect(dataSource.getRepository(Medic).save).toHaveBeenCalledWith(
      expect.objectContaining({ specializare: null, telefon: null, email: null, activ: true }),
    );
  });

  it('returnează 404 pentru medic inexistent la citire și modificare', async () => {
    jest.spyOn(dataSource.getRepository(Medic), 'findOneBy').mockResolvedValue(null);
    jest.spyOn(dataSource.getRepository(Medic), 'findOne').mockResolvedValue(null);
    await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
    await expect(service.update(99, { activ: false })).rejects.toThrow(NotFoundException);
  });

  function mockBuilder() {
    const builder = {
      alias: 'm',
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([doctor()]),
      getManyAndCount: jest.fn().mockResolvedValue([[doctor()], 1]),
    };
    jest
      .spyOn(dataSource.getRepository(Medic), 'createQueryBuilder')
      .mockReturnValue(builder as unknown as SelectQueryBuilder<Medic>);
    return builder;
  }

  it('BR-06: opțiunile exclud inactivii și păstrează filtrul faraCont din F2', async () => {
    const builder = mockBuilder();
    expect(await service.options({ faraCont: 'true' })).toEqual([
      { id: 8, eticheta: 'Dr. Ana Popescu', specializare: null },
    ]);
    expect(builder.where).toHaveBeenCalledWith('m.activ = true');
    expect(builder.leftJoin).toHaveBeenCalledWith(Utilizator, 'u', 'u.medicId = m.id');
    expect(builder.andWhere).toHaveBeenCalledWith('u.id IS NULL');
    builder.leftJoin.mockClear();
    await service.options({ faraCont: 'false' });
    expect(builder.leftJoin).not.toHaveBeenCalled();
  });

  it('BR-06: listează implicit activele, caută toți termenii și paginează cu areCont fără N+1', async () => {
    const builder = mockBuilder();
    jest
      .spyOn(dataSource.getRepository(Utilizator), 'find')
      .mockResolvedValue([Object.assign(new Utilizator(), { medicId: 8, activ: false })]);
    const query = Object.assign(new QueryMediciDto(), {
      search: 'Ana Pop',
      sort: 'specializare',
      order: 'desc',
      page: 2,
      pageSize: 5,
    });
    expect(await service.findAll(query)).toMatchObject({
      total: 1,
      page: 2,
      pageSize: 5,
      items: [{ areCont: true }],
    });
    expect(builder.andWhere).toHaveBeenCalledWith('m.activ = :active', { active: true });
    expect(builder.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('unaccent(lower(m.prenume))'),
      { search0: '%Ana%' },
    );
    expect(builder.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('unaccent(lower(m.specializare))'),
      { search1: '%Pop%' },
    );
    expect(builder.orderBy).toHaveBeenCalledWith('m.specializare', 'DESC');
    expect(builder.skip).toHaveBeenCalledWith(5);
    expect(builder.take).toHaveBeenCalledWith(5);
    builder.andWhere.mockClear();
    await service.findAll(Object.assign(new QueryMediciDto(), { activ: 'toate' }));
    expect(builder.andWhere).not.toHaveBeenCalled();
    await expect(
      service.findAll(Object.assign(new QueryMediciDto(), { sort: 'email' })),
    ).rejects.toThrow('Datele trimise nu sunt valide.');
  });
});
