import { ConflictException, Logger, NotFoundException } from '@nestjs/common';
import { DataSource, type SelectQueryBuilder } from 'typeorm';
import { StareStoc } from '@vetcare/shared';
import { mockTransactions } from '../../../test/transaction-mock';
import { Medicament } from './medicament.entity';
import { MedicamenteService } from './medicamente.service';
import { QueryMedicamenteDto } from './dto/query-medicamente.dto';

describe('MedicamenteService', () => {
  let dataSource: DataSource;
  let service: MedicamenteService;
  let current: Medicament;
  const medicine = (overrides: Partial<Medicament> = {}) =>
    Object.assign(new Medicament(), {
      id: 3,
      denumire: 'Medicament',
      forma: null,
      unitateMasura: 'ml',
      pretUnitar: 3.25,
      stocCurent: 10,
      stocMinim: 4,
      esteVaccin: false,
      activ: true,
      ...overrides,
    });

  beforeEach(() => {
    dataSource = new DataSource({ type: 'postgres' });
    mockTransactions(dataSource);
    current = medicine();
    const repository = dataSource.getRepository(Medicament);
    jest.spyOn(repository, 'findOne').mockResolvedValue(current);
    jest
      .spyOn(repository, 'findOneBy')
      .mockImplementation(async (where) => ('id' in where ? current : null));
    jest.spyOn(repository, 'findOneByOrFail').mockResolvedValue(current);
    jest
      .spyOn(repository, 'create')
      .mockImplementation((dto) => Object.assign(new Medicament(), dto));
    jest.spyOn(repository, 'save').mockResolvedValue(current);
    service = new MedicamenteService(repository, dataSource);
  });
  afterEach(() => jest.restoreAllMocks());

  it('BR-51: creează stocul inițial în tranzacție, cu valorile implicite corecte', async () => {
    await service.create({
      denumire: 'Medicament',
      unitateMasura: 'ml',
      pretUnitar: 3.25,
      esteVaccin: false,
    });
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(dataSource.getRepository(Medicament).save).toHaveBeenCalledWith(
      expect.objectContaining({ stocCurent: 0, stocMinim: 0, forma: null, activ: true }),
    );
  });

  it('BR-04: editarea și dezactivarea modifică numai catalogul, păstrând istoricul', async () => {
    await service.update(3, { activ: false, pretUnitar: 9.99 });
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(dataSource.getRepository(Medicament).findOne).toHaveBeenCalledWith({
      where: { id: 3 },
      lock: { mode: 'pessimistic_write' },
    });
    expect(dataSource.getRepository(Medicament).save).toHaveBeenCalledWith(
      expect.objectContaining({ id: 3, activ: false, pretUnitar: 9.99, stocCurent: 10 }),
    );
  });

  it('refuză denumirile duplicate înaintea scrierii', async () => {
    jest
      .spyOn(dataSource.getRepository(Medicament), 'findOneBy')
      .mockResolvedValue(medicine({ id: 9 }));
    await expect(
      service.create({
        denumire: 'Medicament',
        unitateMasura: 'ml',
        pretUnitar: 3.25,
        esteVaccin: false,
      }),
    ).rejects.toThrow(new ConflictException('Există deja o înregistrare cu această denumire.'));
    await expect(service.update(3, { denumire: 'Medicament' })).rejects.toThrow(ConflictException);
    expect(dataSource.getRepository(Medicament).save).not.toHaveBeenCalled();
  });

  it('BR-51: intrarea incrementează atomic numeric în SQL, sub lock, nu prin adunare JS', async () => {
    const builder = {
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      setParameter: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    const repository = dataSource.getRepository(Medicament);
    jest
      .spyOn(repository, 'createQueryBuilder')
      .mockReturnValue(builder as unknown as SelectQueryBuilder<Medicament>);
    jest.spyOn(repository, 'findOneByOrFail').mockResolvedValue(medicine({ stocCurent: 10.1 }));
    expect(await service.addStock(3, { cantitate: 0.1 })).toMatchObject({ stocCurent: 10.1 });
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(repository.findOne).toHaveBeenCalledWith({
      where: { id: 3 },
      lock: { mode: 'pessimistic_write' },
    });
    const expression = builder.set.mock.calls[0][0] as { stocCurent: () => string };
    expect(expression.stocCurent()).toBe('"stoc_curent" + CAST(:quantity AS numeric)');
    expect(builder.setParameter).toHaveBeenCalledWith('quantity', 0.1);
    expect(builder.where).toHaveBeenCalledWith('id = :id', { id: 3 });
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('BR-50: refuză explicit overflow-ul stocului înainte de DB, inclusiv limita exactă', async () => {
    current.stocCurent = 99999999.99;
    const builder = jest.spyOn(dataSource.getRepository(Medicament), 'createQueryBuilder');
    await expect(service.addStock(3, { cantitate: 0.01 })).rejects.toMatchObject({
      response: {
        statusCode: 400,
        errors: { cantitate: 'Stocul rezultat nu poate depăși 99999999,99.' },
      },
    });
    expect(builder).not.toHaveBeenCalled();
  });

  it('BR-51: ajustarea înlocuiește stocul și loghează doar actorul, medicamentul, motivul și înainte/după', async () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    expect(await service.adjustStock(3, { stocNou: 0, motiv: 'Inventar lunar' }, 12)).toMatchObject(
      { stocCurent: 0, stareStoc: StareStoc.CRITIC },
    );
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith({
      actiune: 'ajustare-stoc',
      actorId: 12,
      medicamentId: 3,
      motiv: 'Inventar lunar',
      stocInainte: 10,
      stocDupa: 0,
    });
  });

  it('BR-51: o ajustare eșuată nu emite log de succes', async () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest
      .spyOn(dataSource.getRepository(Medicament), 'save')
      .mockRejectedValue(new Error('rollback'));
    await expect(
      service.adjustStock(3, { stocNou: 0, motiv: 'Inventar lunar' }, 12),
    ).rejects.toThrow('rollback');
    expect(log).not.toHaveBeenCalled();
  });

  it('BR-52: reproduce exact pragurile view-ului numeric, inclusiv 0.21 / 0.14 și zero', async () => {
    for (const [stock, minimum, state] of [
      [0, 0, StareStoc.OK],
      [0, 0.01, StareStoc.CRITIC],
      [0.13, 0.14, StareStoc.CRITIC],
      [0.14, 0.14, StareStoc.ATENTIE],
      [0.2, 0.14, StareStoc.ATENTIE],
      [0.21, 0.14, StareStoc.OK],
      [0.22, 0.14, StareStoc.OK],
      [0.04, 0.03, StareStoc.ATENTIE],
      [0.05, 0.03, StareStoc.OK],
      [0.01, 0.01, StareStoc.ATENTIE],
      [0.02, 0.01, StareStoc.OK],
      [99999999.99, 66666666.66, StareStoc.OK],
      [99999999.98, 66666666.66, StareStoc.ATENTIE],
    ] as const) {
      current.stocCurent = stock;
      current.stocMinim = minimum;
      expect((await service.findOne(3)).stareStoc).toBe(state);
    }
  });

  it('BR-06: opțiunile exclud inactivii și pot filtra explicit medicamentele non-vaccin', async () => {
    const repository = dataSource.getRepository(Medicament);
    jest.spyOn(repository, 'find').mockResolvedValue([current]);
    expect(await service.options({ esteVaccin: 'false' })).toEqual([
      {
        id: 3,
        eticheta: 'Medicament',
        unitateMasura: 'ml',
        pretUnitar: 3.25,
        stocCurent: 10,
        esteVaccin: false,
      },
    ]);
    expect(repository.find).toHaveBeenCalledWith({
      where: { activ: true, esteVaccin: false },
      order: { denumire: 'ASC', id: 'ASC' },
    });
    await service.options({});
    expect(repository.find).toHaveBeenLastCalledWith({
      where: { activ: true },
      order: { denumire: 'ASC', id: 'ASC' },
    });
  });

  it('BR-52: filtrează în SQL înainte de paginare cu aceeași formulă ca view-ul', async () => {
    const builder = {
      alias: 'm',
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[current], 19]),
    };
    jest
      .spyOn(dataSource.getRepository(Medicament), 'createQueryBuilder')
      .mockReturnValue(builder as unknown as SelectQueryBuilder<Medicament>);
    const query = Object.assign(new QueryMedicamenteDto(), {
      activ: 'toate',
      stareStoc: StareStoc.CRITIC,
      esteVaccin: 'false',
      search: 'Medicament',
      pageSize: 1,
      sort: 'stocCurent',
      order: 'desc',
    });
    expect(await service.findAll(query)).toMatchObject({ total: 19, page: 1, pageSize: 1 });
    expect(builder.andWhere).toHaveBeenCalledWith('m.esteVaccin = :vaccine', { vaccine: false });
    expect(builder.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('m.stocCurent < m.stocMinim * 1.5'),
      { stockState: 'critic' },
    );
    expect(builder.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('unaccent(lower(m.denumire))'),
      { search0: '%Medicament%' },
    );
    expect(builder.orderBy).toHaveBeenCalledWith('m.stocCurent', 'DESC');
    expect(builder.take).toHaveBeenCalledWith(1);
    await expect(service.findAll(Object.assign(query, { sort: 'forma' }))).rejects.toThrow(
      'Datele trimise nu sunt valide.',
    );
  });

  it('returnează 404 pentru medicamentul inexistent la toate mutațiile și citire', async () => {
    jest.spyOn(dataSource.getRepository(Medicament), 'findOne').mockResolvedValue(null);
    jest.spyOn(dataSource.getRepository(Medicament), 'findOneBy').mockResolvedValue(null);
    await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
    await expect(service.update(99, { activ: false })).rejects.toThrow(NotFoundException);
    await expect(service.addStock(99, { cantitate: 1 })).rejects.toThrow(NotFoundException);
    await expect(
      service.adjustStock(99, { stocNou: 0, motiv: 'Inventar lunar' }, 12),
    ).rejects.toThrow(NotFoundException);
  });
});
