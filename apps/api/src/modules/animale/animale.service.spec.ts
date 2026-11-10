import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Sex, StatusProgramare } from '@vetcare/shared';
import { mockTransactions } from '../../../test/transaction-mock';
import { Animal } from './animal.entity';
import { AnimaleService } from './animale.service';
import { QueryAnimaleDto } from './dto/query-animale.dto';
import { CreateAnimalDto } from './dto/create-animal.dto';
import { Proprietar } from '../proprietari/proprietar.entity';
import { Specie } from '../specii/specie.entity';
import { Programare } from '../programari/programare.entity';
import { Consultatie } from '../consultatii/consultatie.entity';
import { Vaccinare } from '../vaccinari/vaccinare.entity';
import { animalFixture, mockBuilder, ownerFixture } from './testing/f4.fixtures';

describe('AnimaleService F4', () => {
  let dataSource: DataSource;
  let service: AnimaleService;
  const createDto = (): CreateAnimalDto => ({
    proprietarId: 8,
    specieId: 1,
    nume: 'R',
    sex: Sex.M,
  });

  beforeEach(() => {
    dataSource = new DataSource({ type: 'postgres' });
    mockTransactions(dataSource);
    const repository = dataSource.getRepository(Animal);
    jest.spyOn(repository, 'findOne').mockResolvedValue(animalFixture());
    jest
      .spyOn(repository, 'findOneBy')
      .mockImplementation(async (where) => ('microcip' in where ? null : animalFixture()));
    jest.spyOn(repository, 'create').mockImplementation((dto) => Object.assign(new Animal(), dto));
    jest.spyOn(repository, 'save').mockImplementation(async (dto) =>
      Object.assign(animalFixture(), dto, {
        id: 12,
        creatLa: new Date('2026-01-02T10:00:00Z'),
      }),
    );
    jest.spyOn(repository, 'delete').mockResolvedValue({ affected: 1, raw: [] });
    jest
      .spyOn(dataSource.getRepository(Proprietar), 'findOne')
      .mockImplementation(async (options) =>
        ownerFixture({ id: Number(options.where && 'id' in options.where ? options.where.id : 8) }),
      );
    jest
      .spyOn(dataSource.getRepository(Specie), 'findOneBy')
      .mockResolvedValue(Object.assign(new Specie(), { id: 1, denumire: 'Câine' }));
    jest.spyOn(dataSource.getRepository(Programare), 'existsBy').mockResolvedValue(false);
    jest.spyOn(dataSource.getRepository(Consultatie), 'existsBy').mockResolvedValue(false);
    jest.spyOn(dataSource.getRepository(Vaccinare), 'existsBy').mockResolvedValue(false);
    service = new AnimaleService(repository, dataSource);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('BR-01: creează animalul cu exact un proprietar activ și valorile implicite corecte', async () => {
    const result = await service.create(createDto());
    expect(result).toEqual({
      id: 12,
      nume: 'R',
      specieId: 1,
      specie: 'Câine',
      rasa: null,
      sex: 'M',
      dataNasterii: null,
      culoare: null,
      microcip: null,
      sterilizat: false,
      activ: true,
      observatii: null,
      proprietarId: 8,
      proprietar: { id: 8, nume: 'Popescu', prenume: 'Ion', telefon: '0722123456' },
      creatLa: '2026-01-02T10:00:00.000Z',
    });
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(dataSource.getRepository(Proprietar).findOne).toHaveBeenCalledWith({
      where: { id: 8 },
      lock: { mode: 'pessimistic_write' },
    });
    const ownerLock = jest.mocked(dataSource.getRepository(Proprietar).findOne).mock
      .invocationCallOrder[0];
    const animalWrite = jest.mocked(dataSource.getRepository(Animal).save).mock
      .invocationCallOrder[0];
    expect(ownerLock).toBeLessThan(animalWrite);
  });

  it('BR-01: permite oricâte animale ale aceluiași proprietar și activ explicit la creare', async () => {
    await service.create({ ...createDto(), activ: false, sterilizat: true });
    await service.create({ ...createDto(), nume: 'Mia' });
    expect(dataSource.getRepository(Animal).save).toHaveBeenCalledTimes(2);
    expect(dataSource.getRepository(Animal).save).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ proprietarId: 8, activ: false, sterilizat: true }),
    );
  });

  it('BR-01: refuză un proprietar inexistent înaintea scrierii', async () => {
    jest.spyOn(dataSource.getRepository(Proprietar), 'findOne').mockResolvedValue(null);
    await expect(service.create(createDto())).rejects.toThrow(
      new BadRequestException('Proprietarul selectat nu există.'),
    );
    expect(dataSource.getRepository(Animal).save).not.toHaveBeenCalled();
  });

  it('BR-01 / BR-06: refuză crearea inclusiv inactivă sub un proprietar inactiv', async () => {
    jest
      .spyOn(dataSource.getRepository(Proprietar), 'findOne')
      .mockResolvedValue(ownerFixture({ activ: false }));
    await expect(service.create({ ...createDto(), activ: false })).rejects.toThrow(
      'Proprietarul selectat este inactiv.',
    );
    expect(dataSource.getRepository(Animal).save).not.toHaveBeenCalled();
  });

  it('refuză o specie inexistentă explicit, fără eroare FK/500', async () => {
    jest.spyOn(dataSource.getRepository(Specie), 'findOneBy').mockResolvedValue(null);
    await expect(service.create(createDto())).rejects.toThrow(
      new BadRequestException('Specia selectată nu există.'),
    );
    expect(dataSource.getRepository(Animal).save).not.toHaveBeenCalled();
  });

  it('BR-02: verifică unicitatea microcipului inclusiv la animale inactive', async () => {
    jest
      .spyOn(dataSource.getRepository(Animal), 'findOneBy')
      .mockResolvedValue(animalFixture({ id: 99, activ: false, microcip: '123456789012345' }));
    await expect(service.create({ ...createDto(), microcip: '123456789012345' })).rejects.toThrow(
      new ConflictException('Există deja un animal cu acest microcip.'),
    );
    expect(dataSource.getRepository(Animal).findOneBy).toHaveBeenCalledWith({
      microcip: '123456789012345',
    });
    expect(dataSource.getRepository(Animal).save).not.toHaveBeenCalled();
  });

  it('BR-02: permite microcipul neschimbat al aceluiași animal și ștergerea sa', async () => {
    jest.spyOn(dataSource.getRepository(Animal), 'findOneBy').mockResolvedValue(
      animalFixture({
        microcip: '123456789012345',
      }),
    );
    expect(await service.update(12, { microcip: '123456789012345' })).toMatchObject({
      microcip: '123456789012345',
    });
    expect(await service.update(12, { microcip: null })).toMatchObject({ microcip: null });
  });

  it('BR-02: refuză schimbarea către microcipul altui animal', async () => {
    jest
      .spyOn(dataSource.getRepository(Animal), 'findOneBy')
      .mockResolvedValueOnce(animalFixture())
      .mockResolvedValueOnce(animalFixture({ id: 99, activ: false }));
    await expect(service.update(12, { microcip: '123456789012345' })).rejects.toThrow(
      'Există deja un animal cu acest microcip.',
    );
    expect(dataSource.getRepository(Animal).save).not.toHaveBeenCalled();
  });

  it.each(['create', 'update'] as const)(
    'BR-03: refuză data nașterii viitoare la %s',
    async (method) => {
      jest.useFakeTimers().setSystemTime(new Date('2026-11-10T12:00:00Z'));
      const result =
        method === 'create'
          ? service.create({ ...createDto(), dataNasterii: '2026-11-11' })
          : service.update(12, { dataNasterii: '2026-11-11' });
      await expect(result).rejects.toThrow(
        new BadRequestException('Data nașterii nu poate fi în viitor.'),
      );
      expect(dataSource.getRepository(Animal).save).not.toHaveBeenCalled();
    },
  );

  it('BR-03: folosește ziua Europe/Bucharest și păstrează YYYY-MM-DD ca text', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-06-10T21:30:00Z'));
    const result = await service.create({ ...createDto(), dataNasterii: '2026-06-11' });
    expect(result.dataNasterii).toBe('2026-06-11');
    expect(dataSource.getRepository(Animal).save).toHaveBeenCalledWith(
      expect.objectContaining({ dataNasterii: '2026-06-11' }),
    );
    await expect(service.update(12, { dataNasterii: '2026-06-12' })).rejects.toThrow(
      'Data nașterii nu poate fi în viitor.',
    );
  });

  it.each([2, 20])(
    'BR-01: la mutare blochează crescător vechiul/noul proprietar înaintea animalului (%i)',
    async (target) => {
      const order: string[] = [];
      jest.spyOn(dataSource.getRepository(Animal), 'findOneBy').mockImplementation(async () => {
        order.push('snapshot');
        return animalFixture();
      });
      jest
        .spyOn(dataSource.getRepository(Proprietar), 'findOne')
        .mockImplementation(async (options) => {
          const id = Number(options.where && 'id' in options.where ? options.where.id : 0);
          order.push(`owner:${id}`);
          return ownerFixture({ id });
        });
      jest.spyOn(dataSource.getRepository(Animal), 'findOne').mockImplementation(async () => {
        order.push('animal');
        return animalFixture();
      });
      expect(await service.update(12, { proprietarId: target })).toMatchObject({
        proprietarId: target,
        proprietar: { id: target },
      });
      expect(order).toEqual([
        'snapshot',
        ...[8, target].sort((a, b) => a - b).map((id) => `owner:${id}`),
        'animal',
      ]);
      expect(dataSource.getRepository(Animal).findOne).toHaveBeenCalledWith({
        where: { id: 12 },
        lock: { mode: 'pessimistic_write' },
      });
    },
  );

  it('BR-01: aceeași asociere blochează proprietarul o singură dată', async () => {
    await service.update(12, { proprietarId: 8 });
    expect(dataSource.getRepository(Proprietar).findOne).toHaveBeenCalledTimes(1);
  });

  it('BR-01: mutarea concurentă urmată de ștergerea vechiului proprietar rămâne 409', async () => {
    jest
      .spyOn(dataSource.getRepository(Proprietar), 'findOne')
      .mockResolvedValueOnce(ownerFixture({ id: 2 }))
      .mockResolvedValueOnce(null);
    jest
      .spyOn(dataSource.getRepository(Animal), 'findOne')
      .mockResolvedValue(animalFixture({ proprietarId: 33 }));
    await expect(service.update(12, { proprietarId: 2 })).rejects.toThrow(
      new ConflictException(
        'Proprietarul animalului s-a schimbat între timp. Reîncărcați datele și încercați din nou.',
      ),
    );
    expect(dataSource.getRepository(Proprietar).findOne).toHaveBeenCalledTimes(2);
    expect(dataSource.getRepository(Animal).save).not.toHaveBeenCalled();
  });

  it('BR-01: mutarea spre un proprietar inexistent este 400 după reverificarea asocierii', async () => {
    jest
      .spyOn(dataSource.getRepository(Proprietar), 'findOne')
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(ownerFixture());
    await expect(service.update(12, { proprietarId: 2 })).rejects.toThrow(
      new BadRequestException('Proprietarul selectat nu există.'),
    );
    expect(dataSource.getRepository(Animal).save).not.toHaveBeenCalled();
  });

  it.each(['update', 'remove'] as const)(
    'BR-01: %s refuză snapshot-ul concurent schimbat cu 409 fără lock nou sub animal',
    async (method) => {
      jest
        .spyOn(dataSource.getRepository(Animal), 'findOne')
        .mockResolvedValue(animalFixture({ proprietarId: 33 }));
      const result =
        method === 'update' ? service.update(12, { proprietarId: 2 }) : service.remove(12);
      await expect(result).rejects.toThrow(
        new ConflictException(
          'Proprietarul animalului s-a schimbat între timp. Reîncărcați datele și încercați din nou.',
        ),
      );
      expect(dataSource.getRepository(Proprietar).findOne).toHaveBeenCalledTimes(
        method === 'update' ? 2 : 1,
      );
      expect(dataSource.getRepository(Proprietar).findOne).not.toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 33 } }),
      );
      expect(dataSource.getRepository(Animal).save).not.toHaveBeenCalled();
      expect(dataSource.getRepository(Animal).delete).not.toHaveBeenCalled();
    },
  );

  it('BR-06: păstrează editarea istorică sub proprietar inactiv fără schimbarea asocierii', async () => {
    jest
      .spyOn(dataSource.getRepository(Proprietar), 'findOne')
      .mockResolvedValue(ownerFixture({ activ: false }));
    const result = await service.update(12, { nume: 'Nou', proprietarId: 8 });
    expect(result).toMatchObject({ nume: 'Nou', proprietarId: 8 });
  });

  it('BR-06: refuză mutarea la un proprietar inactiv', async () => {
    jest
      .spyOn(dataSource.getRepository(Proprietar), 'findOne')
      .mockResolvedValue(ownerFixture({ id: 2, activ: false }));
    await expect(service.update(12, { proprietarId: 2 })).rejects.toThrow(
      'Proprietarul selectat este inactiv.',
    );
    expect(dataSource.getRepository(Animal).save).not.toHaveBeenCalled();
  });

  it('BR-06: refuză reactivarea sub proprietar inactiv, dar permite editarea datelor istorice', async () => {
    jest
      .spyOn(dataSource.getRepository(Proprietar), 'findOne')
      .mockResolvedValue(ownerFixture({ activ: false }));
    jest
      .spyOn(dataSource.getRepository(Animal), 'findOne')
      .mockResolvedValue(animalFixture({ activ: false }));
    await expect(service.update(12, { activ: true })).rejects.toThrow(
      'Proprietarul selectat este inactiv.',
    );
    expect(dataSource.getRepository(Animal).save).not.toHaveBeenCalled();
    expect(await service.update(12, { observatii: 'Istoric' })).toMatchObject({
      activ: false,
      observatii: 'Istoric',
    });
  });

  it('BR-04 / BR-05: dezactivează animalul fără ștergere și fără schimbarea proprietarului', async () => {
    const updateOwners = jest.spyOn(dataSource.getRepository(Proprietar), 'update');
    expect(await service.update(12, { activ: false })).toMatchObject({
      activ: false,
      proprietarId: 8,
    });
    expect(dataSource.getRepository(Animal).delete).not.toHaveBeenCalled();
    expect(updateOwners).not.toHaveBeenCalled();
  });

  it('BR-05: verifică doar status programata și dataOra strict după acum, după ambele lock-uri', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-10T12:00:00Z'));
    jest.spyOn(dataSource.getRepository(Programare), 'existsBy').mockResolvedValue(true);
    await expect(service.update(12, { activ: false })).rejects.toThrow(
      'Există programări viitoare. Anulați-le înainte de dezactivare.',
    );
    expect(dataSource.getRepository(Programare).existsBy).toHaveBeenCalledWith({
      animalId: 12,
      status: StatusProgramare.PROGRAMATA,
      dataOra: expect.objectContaining({
        _type: 'moreThan',
        _value: new Date('2026-11-10T12:00:00Z'),
      }),
    });
    const ownerLock = jest.mocked(dataSource.getRepository(Proprietar).findOne).mock
      .invocationCallOrder[0];
    const animalLock = jest.mocked(dataSource.getRepository(Animal).findOne).mock
      .invocationCallOrder[0];
    const check = jest.mocked(dataSource.getRepository(Programare).existsBy).mock
      .invocationCallOrder[0];
    expect(ownerLock).toBeLessThan(animalLock);
    expect(animalLock).toBeLessThan(check);
    expect(dataSource.getRepository(Animal).save).not.toHaveBeenCalled();
  });

  it('BR-05: editarea fără dezactivare nu verifică programările', async () => {
    await service.update(12, { culoare: 'Maro' });
    expect(dataSource.getRepository(Programare).existsBy).not.toHaveBeenCalled();
  });

  it.each([Programare, Consultatie, Vaccinare])(
    'BR-04: refuză ștergerea când există referințe %p, inclusiv vaccinări externe',
    async (entity) => {
      jest.spyOn(dataSource.getRepository(entity), 'existsBy').mockResolvedValue(true);
      await expect(service.remove(12)).rejects.toThrow(
        'Înregistrarea este folosită în alte evidențe și nu poate fi ștearsă. O puteți dezactiva.',
      );
      expect(dataSource.getRepository(entity).existsBy).toHaveBeenCalledWith({ animalId: 12 });
      expect(dataSource.getRepository(Animal).delete).not.toHaveBeenCalled();
    },
  );

  it('BR-04: șterge animalul fără istoric numai după proprietar→animal și toate verificările', async () => {
    await service.remove(12);
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    for (const entity of [Programare, Consultatie, Vaccinare])
      expect(dataSource.getRepository(entity).existsBy).toHaveBeenCalledWith({ animalId: 12 });
    expect(dataSource.getRepository(Animal).delete).toHaveBeenCalledWith(12);
    const ownerLock = jest.mocked(dataSource.getRepository(Proprietar).findOne).mock
      .invocationCallOrder[0];
    const animalLock = jest.mocked(dataSource.getRepository(Animal).findOne).mock
      .invocationCallOrder[0];
    const deletion = jest.mocked(dataSource.getRepository(Animal).delete).mock
      .invocationCallOrder[0];
    expect(ownerLock).toBeLessThan(animalLock);
    expect(animalLock).toBeLessThan(deletion);
  });

  it('BR-06: permite citirea animalelor inactive și returnează exact antetul pacientului', async () => {
    jest
      .spyOn(dataSource.getRepository(Animal), 'findOne')
      .mockResolvedValue(animalFixture({ activ: false }));
    const result = await service.findOne(12);
    expect(result.activ).toBe(false);
    expect(result.specie).toBe('Câine');
    expect(result.dataNasterii).toBe('2020-02-29');
    expect(result).not.toHaveProperty('consultatii');
    expect(result.proprietar).toEqual({
      id: 8,
      nume: 'Popescu',
      prenume: 'Ion',
      telefon: '0722123456',
    });
  });

  it.each(['findOne', 'update', 'remove'] as const)(
    'returnează 404 pentru %s inexistent',
    async (method) => {
      jest.spyOn(dataSource.getRepository(Animal), 'findOneBy').mockResolvedValue(null);
      jest.spyOn(dataSource.getRepository(Animal), 'findOne').mockResolvedValue(null);
      const result = method === 'update' ? service.update(99, {}) : service[method](99);
      await expect(result).rejects.toThrow(new NotFoundException('Animalul nu a fost găsit.'));
    },
  );

  it('BR-06: opțiunile exclud și animalele active ale proprietarilor inactivi, max 20', async () => {
    const builder = mockBuilder(dataSource.getRepository(Animal), 'a', [animalFixture()]);
    expect(await service.options({ search: 'Rex Pop' })).toEqual([
      { id: 12, eticheta: 'Rex (Câine) — Popescu Ion', proprietarId: 8 },
    ]);
    expect(builder.where).toHaveBeenCalledWith('a.activ = true');
    expect(builder.andWhere).toHaveBeenCalledWith('p.activ = true');
    expect(builder.take).toHaveBeenCalledWith(20);
    expect(builder.orderBy).toHaveBeenCalledWith('a.nume', 'ASC');
  });

  it('BR-06: listează activele, filtrează, caută toți termenii și păstrează totalul paginat', async () => {
    const builder = mockBuilder(dataSource.getRepository(Animal), 'a', [animalFixture()]);
    builder.getManyAndCount.mockResolvedValue([[animalFixture()], 51]);
    const result = await service.findAll(
      Object.assign(new QueryAnimaleDto(), {
        specieId: 1,
        proprietarId: 8,
        search: 'Rex 0722 123',
        page: 3,
        pageSize: 10,
      }),
    );
    expect(result).toMatchObject({ total: 51, page: 3, pageSize: 10, items: [{ id: 12 }] });
    expect(builder.andWhere).toHaveBeenCalledWith('a.activ = :active', { active: true });
    expect(builder.andWhere).toHaveBeenCalledWith('a.specieId = :specieId', { specieId: 1 });
    expect(builder.andWhere).toHaveBeenCalledWith('a.proprietarId = :proprietarId', {
      proprietarId: 8,
    });
    expect(builder.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('unaccent(lower(a.microcip))'),
      { search0: '%Rex%' },
    );
    expect(builder.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('unaccent(lower(p.telefon))'),
      { search1: '%0722%' },
    );
    expect(builder.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('unaccent(lower(p.prenume))'),
      { search2: '%123%' },
    );
    expect(builder.skip).toHaveBeenCalledWith(20);
    expect(builder.take).toHaveBeenCalledWith(10);
    expect(builder.andWhere).not.toHaveBeenCalledWith('p.activ = true');
  });

  it.each([
    ['nume', 'a.nume'],
    ['specie', 's.denumire'],
    ['proprietar', 'p.nume'],
    ['dataNasterii', 'a.dataNasterii'],
    ['creatLa', 'a.creatLa'],
  ])('suportă sortarea %s', async (sort, field) => {
    const builder = mockBuilder(dataSource.getRepository(Animal), 'a');
    await service.findAll(Object.assign(new QueryAnimaleDto(), { sort, order: 'desc' }));
    expect(builder.orderBy).toHaveBeenCalledWith(field, 'DESC');
    expect(builder.addOrderBy).toHaveBeenCalledWith('a.id', 'ASC');
  });

  it('BR-06: filtrul toate nu ascunde inactivii și sortările arbitrare sunt respinse', async () => {
    const builder = mockBuilder(dataSource.getRepository(Animal), 'a');
    await service.findAll(Object.assign(new QueryAnimaleDto(), { activ: 'toate' }));
    expect(builder.andWhere).not.toHaveBeenCalled();
    await expect(
      service.findAll(Object.assign(new QueryAnimaleDto(), { sort: 'microcip' })),
    ).rejects.toThrow('Datele trimise nu sunt valide.');
  });
});
