import { ConflictException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { StatusProgramare } from '@vetcare/shared';
import { mockTransactions } from '../../../test/transaction-mock';
import { Proprietar } from './proprietar.entity';
import { ProprietariService } from './proprietari.service';
import { QueryProprietariDto } from './dto/query-proprietari.dto';
import { Animal } from '../animale/animal.entity';
import { Programare } from '../programari/programare.entity';
import { animalFixture, mockBuilder, ownerFixture } from '../animale/testing/f4.fixtures';

describe('ProprietariService F4', () => {
  let dataSource: DataSource;
  let service: ProprietariService;

  beforeEach(() => {
    dataSource = new DataSource({ type: 'postgres' });
    mockTransactions(dataSource);
    const repository = dataSource.getRepository(Proprietar);
    jest.spyOn(repository, 'findOne').mockResolvedValue(ownerFixture());
    jest.spyOn(repository, 'findOneBy').mockResolvedValue(ownerFixture());
    jest
      .spyOn(repository, 'create')
      .mockImplementation((dto) => Object.assign(new Proprietar(), dto));
    jest.spyOn(repository, 'save').mockImplementation(async (dto) =>
      Object.assign(ownerFixture(), dto, {
        id: 8,
        creatLa: new Date('2026-01-01T10:00:00Z'),
      }),
    );
    jest.spyOn(repository, 'delete').mockResolvedValue({ affected: 1, raw: [] });
    const animals = dataSource.getRepository(Animal);
    jest.spyOn(animals, 'countBy').mockResolvedValue(2);
    jest.spyOn(animals, 'existsBy').mockResolvedValue(false);
    jest
      .spyOn(animals, 'find')
      .mockResolvedValue([animalFixture(), animalFixture({ id: 13, activ: false })]);
    jest.spyOn(dataSource.getRepository(Programare), 'existsBy').mockResolvedValue(false);
    service = new ProprietariService(repository, dataSource);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('BR-01: creează un proprietar activ fără animale și normalizează absența opționalelor', async () => {
    const result = await service.create({ nume: 'Popescu', prenume: 'Ion', telefon: '0722123456' });
    expect(result).toEqual({
      id: 8,
      nume: 'Popescu',
      prenume: 'Ion',
      telefon: '0722123456',
      email: null,
      adresa: null,
      observatii: null,
      activ: true,
      creatLa: '2026-01-01T10:00:00.000Z',
      nrAnimale: 0,
    });
    expect(dataSource.getRepository(Proprietar).save).toHaveBeenCalledWith(
      expect.objectContaining({ activ: true, email: null, adresa: null, observatii: null }),
    );
  });

  it('BR-01 / BR-06: detaliul include și numără toate animalele, inclusiv inactivele', async () => {
    jest
      .spyOn(dataSource.getRepository(Proprietar), 'findOneBy')
      .mockResolvedValue(ownerFixture({ activ: false }));
    const result = await service.findOne(8);
    expect(result.activ).toBe(false);
    expect(result.nrAnimale).toBe(2);
    expect(result.animale.map((animal) => animal.activ)).toEqual([true, false]);
    expect(result.animale[0]).toMatchObject({
      specie: 'Câine',
      proprietar: { id: 8, nume: 'Popescu', prenume: 'Ion', telefon: '0722123456' },
      dataNasterii: '2020-02-29',
      creatLa: '2026-01-02T10:00:00.000Z',
    });
    expect(dataSource.getRepository(Animal).find).toHaveBeenCalledWith({
      where: { proprietarId: 8 },
      relations: { specie: true, proprietar: true },
      order: { nume: 'ASC', id: 'ASC' },
    });
  });

  it('BR-04 / BR-05: dezactivează numai proprietarul, sub lock, fără cascadă pe animale', async () => {
    const updateAnimals = jest.spyOn(dataSource.getRepository(Animal), 'update');
    const deleteOwner = dataSource.getRepository(Proprietar).delete;
    expect(await service.update(8, { activ: false })).toMatchObject({ activ: false, nrAnimale: 2 });
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(dataSource.getRepository(Proprietar).findOne).toHaveBeenCalledWith({
      where: { id: 8 },
      lock: { mode: 'pessimistic_write' },
    });
    expect(dataSource.getRepository(Animal).countBy).toHaveBeenCalledWith({ proprietarId: 8 });
    expect(updateAnimals).not.toHaveBeenCalled();
    expect(deleteOwner).not.toHaveBeenCalled();
  });

  it('BR-05: refuză strict programările viitoare programata ale oricărui animal', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-10T12:00:00Z'));
    jest.spyOn(dataSource.getRepository(Programare), 'existsBy').mockResolvedValue(true);
    await expect(service.update(8, { activ: false })).rejects.toThrow(
      new ConflictException('Există programări viitoare. Anulați-le înainte de dezactivare.'),
    );
    expect(dataSource.getRepository(Programare).existsBy).toHaveBeenCalledWith({
      animal: { proprietarId: 8 },
      status: StatusProgramare.PROGRAMATA,
      dataOra: expect.objectContaining({
        _type: 'moreThan',
        _value: new Date('2026-11-10T12:00:00Z'),
      }),
    });
    const lockCall = jest.mocked(dataSource.getRepository(Proprietar).findOne).mock
      .invocationCallOrder[0];
    const checkCall = jest.mocked(dataSource.getRepository(Programare).existsBy).mock
      .invocationCallOrder[0];
    expect(lockCall).toBeLessThan(checkCall);
    expect(dataSource.getRepository(Proprietar).save).not.toHaveBeenCalled();
  });

  it('BR-05: editează date istorice și reactivează fără verificări sau cascadări necerute', async () => {
    jest
      .spyOn(dataSource.getRepository(Proprietar), 'findOne')
      .mockResolvedValue(ownerFixture({ activ: false }));
    await service.update(8, { observatii: 'Actualizat', activ: true });
    expect(dataSource.getRepository(Programare).existsBy).not.toHaveBeenCalled();
    expect(dataSource.getRepository(Proprietar).save).toHaveBeenCalledWith(
      expect.objectContaining({ observatii: 'Actualizat', activ: true }),
    );
  });

  it('BR-04: refuză ștergerea când există animale, inclusiv inactive', async () => {
    jest.spyOn(dataSource.getRepository(Animal), 'existsBy').mockResolvedValue(true);
    await expect(service.remove(8)).rejects.toThrow(
      'Înregistrarea este folosită în alte evidențe și nu poate fi ștearsă. O puteți dezactiva.',
    );
    expect(dataSource.getRepository(Animal).existsBy).toHaveBeenCalledWith({ proprietarId: 8 });
    expect(dataSource.getRepository(Proprietar).delete).not.toHaveBeenCalled();
  });

  it('BR-04: șterge fizic numai proprietarul fără referințe sub lock tranzacțional', async () => {
    await service.remove(8);
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(dataSource.getRepository(Proprietar).findOne).toHaveBeenCalledWith({
      where: { id: 8 },
      lock: { mode: 'pessimistic_write' },
    });

    expect(dataSource.getRepository(Proprietar).delete).toHaveBeenCalledWith(8);
  });

  it.each(['findOne', 'update', 'remove'] as const)(
    'returnează 404 pentru %s inexistent',
    async (method) => {
      jest.spyOn(dataSource.getRepository(Proprietar), 'findOneBy').mockResolvedValue(null);
      jest.spyOn(dataSource.getRepository(Proprietar), 'findOne').mockResolvedValue(null);
      const result = method === 'update' ? service.update(99, {}) : service[method](99);
      await expect(result).rejects.toThrow(new NotFoundException('Proprietarul nu a fost găsit.'));
    },
  );

  it('BR-06: caută toți termenii, telefon cu spații și animale fără multiplicarea rândurilor', async () => {
    const builder = mockBuilder(dataSource.getRepository(Proprietar), 'p');
    builder.getCount.mockResolvedValue(31);
    builder.getRawMany.mockResolvedValue([{ ...ownerFixture(), nrAnimale: '3' }]);
    const result = await service.findAll(
      Object.assign(new QueryProprietariDto(), {
        search: 'Ion 0722 123 Rex',
        page: 2,
        pageSize: 5,
      }),
    );
    expect(result).toMatchObject({ total: 31, page: 2, pageSize: 5, items: [{ nrAnimale: 3 }] });
    expect(builder.andWhere).toHaveBeenCalledWith('p.activ = :active', { active: true });
    for (const [index, term] of ['Ion', '0722', '123', 'Rex'].entries()) {
      expect(builder.andWhere).toHaveBeenCalledWith(
        expect.stringContaining('EXISTS (SELECT 1 FROM animale sa'),
        {
          [`search${index}`]: `%${term}%`,
        },
      );
    }
    expect(builder.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('unaccent(lower(p.telefon))'),
      {
        search1: '%0722%',
      },
    );
    expect(builder.skip).toHaveBeenCalledWith(5);
    expect(builder.take).toHaveBeenCalledWith(5);
    expect(builder.orderBy).toHaveBeenLastCalledWith('p.nume', 'ASC');
    expect(builder.addOrderBy).toHaveBeenCalledWith('p.prenume', 'ASC');
    expect(builder.getCount).toHaveBeenCalledTimes(1);
  });

  it.each(['false', 'toate'] as const)('BR-06: suportă filtrul %s', async (activ) => {
    const builder = mockBuilder(dataSource.getRepository(Proprietar), 'p');
    await service.findAll(Object.assign(new QueryProprietariDto(), { activ }));
    if (activ === 'false')
      expect(builder.andWhere).toHaveBeenCalledWith('p.activ = :active', { active: false });
    else expect(builder.andWhere).not.toHaveBeenCalled();
  });

  it.each([
    ['nrAnimale', '"nrAnimale"'],
    ['creatLa', 'p.creatLa'],
  ])('sortează %s descrescător și păstrează ID-ul ca departajare', async (sort, field) => {
    const builder = mockBuilder(dataSource.getRepository(Proprietar), 'p');
    await service.findAll(Object.assign(new QueryProprietariDto(), { sort, order: 'desc' }));
    expect(builder.orderBy).toHaveBeenCalledWith(field, 'DESC');
    expect(builder.addOrderBy).toHaveBeenCalledWith('p.id', 'ASC');
  });

  it('refuză sortări arbitrare', async () => {
    mockBuilder(dataSource.getRepository(Proprietar), 'p');
    await expect(
      service.findAll(Object.assign(new QueryProprietariDto(), { sort: 'telefon' })),
    ).rejects.toThrow('Datele trimise nu sunt valide.');
  });

  it('BR-06: opțiunile sunt active, ordonate și limitate la 20', async () => {
    const builder = mockBuilder(dataSource.getRepository(Proprietar), 'p', [ownerFixture()]);
    expect(await service.options({ search: 'Pop Ion' })).toEqual([
      { id: 8, eticheta: 'Popescu Ion — 0722123456' },
    ]);
    expect(builder.where).toHaveBeenCalledWith('p.activ = true');
    expect(builder.take).toHaveBeenCalledWith(20);
    expect(builder.orderBy).toHaveBeenCalledWith('p.nume', 'ASC');
    expect(builder.addOrderBy).toHaveBeenCalledWith('p.prenume', 'ASC');
    expect(builder.getCount).not.toHaveBeenCalled();
  });
});
