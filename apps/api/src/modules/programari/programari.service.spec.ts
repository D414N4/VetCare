import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { DataSource, type EntityManager, type Repository } from 'typeorm';
import { Rol, StatusProgramare, type UtilizatorDto } from '@vetcare/shared';
import { Animal } from '../animale/animal.entity';
import { Medic } from '../medici/medic.entity';
import { Proprietar } from '../proprietari/proprietar.entity';
import { Programare } from './programare.entity';
import { ProgramariService } from './programari.service';
import { QueryListaProgramariDto } from './dto/query-programari.dto';
import { toProgramareDto } from './programare.mapper';

const user = { id: 8, rol: Rol.RECEPTIE, medicId: null } as UtilizatorDto;
const ownUser = { ...user, rol: Rol.MEDIC, medicId: 2 };
const slotMessage = 'Ora și durata trebuie să fie multipli de 15 minute.';
const hoursMessage = 'Programarea trebuie să fie de luni până vineri, între 09:00 și 17:00.';
const inactiveMessage = 'Animalul sau medicul selectat este inactiv.';

describe('ProgramariService', () => {
  let service: ProgramariService;
  let owner: Proprietar;
  let animal: Animal;
  let medic: Medic;
  let value: Programare;
  let lockedValue: Programare;
  let lockedAnimal: Animal;
  let trace: string[];
  let builder: ReturnType<typeof makeBuilder>;
  let repository: ReturnType<typeof makeRepository>;
  let animalRepository: ReturnType<typeof makeRepository>;
  let medicRepository: ReturnType<typeof makeRepository>;
  let ownerRepository: ReturnType<typeof makeRepository>;
  let dataSource: DataSource;

  function makeBuilder() {
    const result = {
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      leftJoinAndMapOne: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getOne: jest.fn(),
      getMany: jest.fn(),
      getManyAndCount: jest.fn(),
      getExists: jest.fn().mockResolvedValue(false),
      alias: 'p',
    };
    return result;
  }

  function makeRepository() {
    return {
      findOneBy: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn((input: Partial<Programare>) => input),
      save: jest.fn(async (input: Partial<Programare>) => ({ id: 1, ...input })),
      createQueryBuilder: jest.fn(() => builder),
    };
  }

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-09T06:00:00Z'));
    trace = [];
    owner = Object.assign(new Proprietar(), {
      id: 10,
      activ: true,
      nume: 'Popescu',
      prenume: 'Ion',
      telefon: '0722222222',
    });
    animal = Object.assign(new Animal(), {
      id: 3,
      proprietarId: 10,
      activ: true,
      nume: 'Rex',
      proprietar: owner,
      specie: { denumire: 'Câine' },
    });
    medic = Object.assign(new Medic(), { id: 2, activ: true, nume: 'Pop', prenume: 'Ana' });
    value = Object.assign(new Programare(), {
      id: 1,
      animalId: 3,
      medicId: 2,
      animal,
      medic,
      dataOra: new Date('2026-11-09T07:00:00Z'),
      dataOraSfarsit: new Date('2026-11-09T07:30:00Z'),
      motiv: 'Control',
      status: StatusProgramare.PROGRAMATA,
      creatDeId: 8,
      creatDe: { id: 8, numeComplet: 'Recepție' },
      creatLa: new Date('2026-11-08T10:00:00Z'),
    });
    lockedValue = value;
    lockedAnimal = animal;
    builder = makeBuilder();
    builder.getOne.mockImplementation(async () => value);
    builder.getMany.mockImplementation(async () => [value]);
    builder.getManyAndCount.mockImplementation(async () => [[value], 1]);
    repository = makeRepository();
    animalRepository = makeRepository();
    medicRepository = makeRepository();
    ownerRepository = makeRepository();
    repository.findOneBy.mockImplementation(async () => ({ ...value }));
    repository.findOne.mockImplementation(async () => {
      trace.push('programare');
      return lockedValue;
    });
    animalRepository.findOneBy.mockImplementation(async () => ({ ...animal }));
    animalRepository.findOne.mockImplementation(async () => {
      trace.push('animal');
      return lockedAnimal;
    });
    ownerRepository.findOne.mockImplementation(async () => {
      trace.push('owner');
      return owner;
    });
    medicRepository.findOneBy.mockImplementation(async () => medic);
    medicRepository.findOne.mockImplementation(async ({ where }: { where: { id: number } }) => {
      trace.push(`medic:${where.id}`);
      return { ...medic, id: where.id };
    });
    const manager = {
      getRepository: jest.fn((target: unknown) => {
        if (target === Programare) return repository;
        if (target === Animal) return animalRepository;
        if (target === Medic) return medicRepository;
        if (target === Proprietar) return ownerRepository;
        throw new Error('Unexpected repository');
      }),
    } as unknown as EntityManager;
    dataSource = {
      transaction: async <T>(run: (manager: EntityManager) => Promise<T>) => run(manager),
      getRepository: manager.getRepository,
    } as unknown as DataSource;
    service = new ProgramariService(repository as unknown as Repository<Programare>, dataSource);
  });

  afterEach(() => jest.useRealTimers());

  function create(
    overrides: Partial<{ dataOra: string; durataMin: number; medicId: number }> = {},
  ) {
    return service.create(
      {
        animalId: 3,
        medicId: 2,
        dataOra: '2026-11-09T09:00:00+02:00',
        durataMin: 30,
        motiv: 'Control',
        ...overrides,
      },
      user,
    );
  }

  it('BR-10: acceptă începutul programului și sfârșitul exact la 17:00', async () => {
    await create();
    await create({ dataOra: '2026-11-09T16:45:00+02:00', durataMin: 15 });
    expect(repository.save).toHaveBeenLastCalledWith(
      expect.objectContaining({
        dataOraSfarsit: new Date('2026-11-09T15:00:00Z'),
      }),
    );
  });

  it.each([
    ['2026-11-09T08:45:00+02:00', 30],
    ['2026-11-09T17:00:00+02:00', 15],
    ['2026-11-09T16:45:00+02:00', 30],
    ['2026-11-14T09:00:00+02:00', 30],
    ['2026-11-15T09:00:00+02:00', 30],
    ['2026-11-09T23:45:00+02:00', 30],
  ])('BR-10: refuză în afara programului %s / %i', async (dataOra, durataMin) => {
    await expect(create({ dataOra, durataMin })).rejects.toThrow(hoursMessage);
    expect(builder.getExists).not.toHaveBeenCalled();
  });

  it.each([0, -15, 14, 16, 241, 255, 15.5])('BR-11: refuză durata %i', async (durataMin) => {
    await expect(create({ durataMin })).rejects.toThrow(slotMessage);
  });

  it.each(['09:01:00', '09:00:01', '09:00:00.001', '08:59:00'])(
    'BR-11: refuză minute/secunde/milisecunde nealiniate %s înainte de BR-10',
    async (time) => {
      await expect(create({ dataOra: `2026-11-09T${time}+02:00` })).rejects.toThrow(slotMessage);
    },
  );

  it.each([15, 240])('BR-11: acceptă durata limită %i', async (durataMin) => {
    await expect(create({ durataMin })).resolves.toBeDefined();
  });

  it('BR-12: refuză trecutul după validarea programului', async () => {
    jest.setSystemTime(new Date('2026-11-09T07:00:01Z'));
    await expect(create()).rejects.toThrow('Programarea nu poate fi în trecut.');
    await expect(create({ dataOra: '2026-11-08T09:00:00+02:00' })).rejects.toThrow(hoursMessage);
  });

  it('BR-12: acceptă începutul exact acum, dar refuză mutarea în trecut', async () => {
    jest.setSystemTime(value.dataOra);
    await expect(create()).resolves.toBeDefined();
    jest.setSystemTime(new Date('2026-11-09T08:00:00Z'));
    await expect(service.update(1, { dataOra: '2026-11-09T07:15:00Z' })).rejects.toThrow(
      'Programarea nu poate fi în trecut.',
    );
  });

  it('BR-13: refuză suprapunerea înainte de scriere', async () => {
    builder.getExists.mockResolvedValue(true);
    await expect(create()).rejects.toThrow('Medicul are deja o programare în intervalul ales.');
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('BR-13: verifică half-open, statusurile ocupate și auto-excluderea PATCH', async () => {
    await service.update(1, { durataMin: 45 });
    expect(builder.andWhere).toHaveBeenCalledWith('p.id <> :id', { id: 1 });
    expect(builder.andWhere).toHaveBeenCalledWith('p.status IN (:...statuses)', {
      statuses: ['programata', 'efectuata'],
    });
    expect(builder.andWhere).toHaveBeenCalledWith(
      'p.dataOra < :end AND p.dataOraSfarsit > :start',
      { start: value.dataOra, end: new Date('2026-11-09T07:45:00Z') },
    );
    await create();
    expect(builder.andWhere).toHaveBeenCalledWith('p.id <> :id', { id: 0 });
  });

  it.each(['animal', 'medic', 'owner'])(
    'BR-14: refuză %s inactiv înaintea BR-11, BR-10, BR-12 și BR-13',
    async (kind) => {
      if (kind === 'animal') animal.activ = false;
      if (kind === 'medic') medic.activ = false;
      if (kind === 'owner') owner.activ = false;
      builder.getExists.mockResolvedValue(true);
      await expect(create({ dataOra: '2026-11-07T08:01:01Z', durataMin: -1 })).rejects.toThrow(
        inactiveMessage,
      );
      expect(builder.getExists).not.toHaveBeenCalled();
    },
  );

  it('BR-14: revalidează referințele la mutare dar permite metadate istorice', async () => {
    owner.activ = false;
    animal.activ = false;
    medic.activ = false;
    jest.setSystemTime(new Date('2026-11-10T08:00:00Z'));
    await expect(service.update(1, { motiv: 'Control modificat' })).resolves.toBeDefined();
    await expect(service.update(1, { dataOra: '2026-11-11T07:00:00Z' })).rejects.toThrow(
      inactiveMessage,
    );
  });

  it.each(['efectuata', 'anulata', 'neprezentat'] as const)(
    'BR-15: statusul %s este final pentru ambele acțiuni',
    async (status) => {
      value.status = status;
      await expect(service.changeStatus(1, 'anulata')).rejects.toThrow(
        'Tranziție de status nepermisă.',
      );
      await expect(service.changeStatus(1, 'neprezentat')).rejects.toThrow(
        'Tranziție de status nepermisă.',
      );
      expect(repository.save).not.toHaveBeenCalled();
    },
  );

  it.each(['2026-11-09T06:59:59Z', '2026-11-09T07:00:00Z'])(
    'BR-15: neprezentat nu este permis înainte sau exact la început (%s)',
    async (now) => {
      jest.setSystemTime(new Date(now));
      await expect(service.changeStatus(1, 'neprezentat')).rejects.toThrow(ConflictException);
    },
  );

  it('BR-15: neprezentat strict după început, cu referințe inactive și fără lockuri pe părinți', async () => {
    jest.setSystemTime(new Date('2026-11-09T07:00:00.001Z'));
    animal.activ = false;
    medic.activ = false;
    await service.changeStatus(1, 'neprezentat');
    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'neprezentat' }),
    );
    expect(trace).toEqual(['programare']);
  });

  it.each(['2026-11-09T06:00:00Z', '2026-11-12T06:00:00Z'])(
    'BR-15: anulare oricând (%s) fără verificări de activitate',
    async (now) => {
      jest.setSystemTime(new Date(now));
      owner.activ = false;
      await service.changeStatus(1, 'anulata');
      expect(repository.save).toHaveBeenCalledWith(expect.objectContaining({ status: 'anulata' }));
    },
  );

  it.each(['efectuata', 'anulata', 'neprezentat'] as const)(
    'BR-16: refuză modificarea unei programări %s',
    async (status) => {
      value.status = status;
      await expect(service.update(1, { motiv: 'Control nou' })).rejects.toThrow(
        'Doar programările active pot fi modificate.',
      );
      expect(repository.save).not.toHaveBeenCalled();
    },
  );

  it('BR-14: serializează crearea cu dezactivarea părinților și atribuie creatorul autentic', async () => {
    await create();
    expect(trace).toEqual(['owner', 'animal', 'medic:2']);
    expect(repository.save).toHaveBeenCalledWith(expect.objectContaining({ creatDeId: 8 }));
    expect(repository.save.mock.calls[0][0]).not.toHaveProperty('creatDe');
    for (const repo of [ownerRepository, animalRepository, medicRepository])
      expect(repo.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          lock: { mode: 'pessimistic_write' },
        }),
      );
  });

  it('BR-14: ordonează lockurile proprietar → animal → medici crescător → programare', async () => {
    value.medicId = 9;
    await service.update(1, { medicId: 2 });
    expect(trace).toEqual(['owner', 'animal', 'medic:2', 'medic:9', 'programare']);
  });

  it('BR-14: transferul concurent al animalului produce 409 fără lock nou de proprietar', async () => {
    lockedAnimal = Object.assign(new Animal(), animal, { proprietarId: 99 });
    await expect(create()).rejects.toThrow(ConflictException);
    expect(trace).toEqual(['owner', 'animal']);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('BR-14: folosește activitatea recitită după lock, nu snapshotul anterior', async () => {
    lockedAnimal = Object.assign(new Animal(), animal, { activ: false });
    await expect(create()).rejects.toThrow(inactiveMessage);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('BR-14: dispariția proprietarului după snapshot produce 409 fără lockuri suplimentare', async () => {
    ownerRepository.findOne.mockResolvedValue(null);
    await expect(create()).rejects.toThrow(ConflictException);
    expect(trace).toEqual(['animal']);
    expect(medicRepository.findOne).not.toHaveBeenCalled();
  });

  it.each([{ animalId: 99 }, { medicId: 99 }])(
    'BR-14: asocieri concurente programare %j produc 409 fără lock nou',
    async (changes) => {
      lockedValue = Object.assign(new Programare(), value, changes);
      await expect(service.update(1, { motiv: 'Control nou' })).rejects.toThrow(ConflictException);
      expect(trace).toEqual(['owner', 'animal', 'medic:2', 'programare']);
      expect(repository.save).not.toHaveBeenCalled();
    },
  );

  it('ACL: forțează medicul propriu în calendar și în lista paginată', async () => {
    await service.calendar({ de: '2026-11-01', pana: '2026-11-30', medicId: [9] }, ownUser);
    await service.findAll(Object.assign(new QueryListaProgramariDto(), { medicId: [9] }), ownUser);
    expect(builder.andWhere).toHaveBeenCalledWith('p.medicId IN (:...medicIds)', { medicIds: [2] });
    expect(builder.andWhere).not.toHaveBeenCalledWith('p.medicId IN (:...medicIds)', {
      medicIds: [9],
    });
    expect(builder.orderBy).toHaveBeenLastCalledWith('p.dataOra', 'DESC');
  });

  it('R1/ACL: programările viitoare ale animalului; medicul vede doar ale lui', async () => {
    expect(await service.upcomingForAnimal(3, user)).toHaveLength(1);
    expect(builder.where).toHaveBeenCalledWith('p.animalId = :animalId', { animalId: 3 });
    expect(builder.andWhere).toHaveBeenCalledWith('p.status = :status', {
      status: StatusProgramare.PROGRAMATA,
    });
    expect(builder.andWhere).toHaveBeenCalledWith('p.dataOra >= now()');
    expect(builder.andWhere).not.toHaveBeenCalledWith('p.medicId = :medicId', expect.anything());
    expect(builder.orderBy).toHaveBeenLastCalledWith('p.dataOra', 'ASC');
    await service.upcomingForAnimal(3, ownUser);
    expect(builder.andWhere).toHaveBeenCalledWith('p.medicId = :medicId', { medicId: 2 });
  });

  it('ACL: detaliul altui medic este 403, medicul fără asociere nu primește date', async () => {
    await expect(service.findOne(1, { ...ownUser, medicId: 9 })).rejects.toThrow(
      'Puteți vedea doar programările proprii.',
    );
    await expect(
      service.findAll(new QueryListaProgramariDto(), { ...ownUser, medicId: null }),
    ).rejects.toThrow(ForbiddenException);
    await expect(service.findOne(1, ownUser)).resolves.toHaveProperty('id', 1);
  });

  it('resurse inexistente: detaliu, editare, acțiuni și referințe noi sunt refuzate', async () => {
    builder.getOne.mockResolvedValue(null);
    await expect(service.findOne(99, user)).rejects.toThrow('Programarea nu a fost găsită.');
    repository.findOneBy.mockResolvedValue(null);
    await expect(service.update(99, { motiv: 'Control' })).rejects.toThrow(
      'Programarea nu a fost găsită.',
    );
    repository.findOne.mockResolvedValue(null);
    await expect(service.changeStatus(99, 'anulata')).rejects.toThrow(
      'Programarea nu a fost găsită.',
    );
    animalRepository.findOneBy.mockResolvedValue(null);
    await expect(create()).rejects.toThrow('Animalul selectat nu există.');
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('calendar: perioadă obligatorie, maximum 62 de zile inclusive, fără paginare', async () => {
    await expect(service.calendar({ de: '', pana: '' }, user)).rejects.toThrow(BadRequestException);
    await expect(
      service.calendar({ de: '2026-01-01', pana: '2026-03-03' }, user),
    ).resolves.toHaveLength(1);
    await expect(service.calendar({ de: '2026-01-01', pana: '2026-03-04' }, user)).rejects.toThrow(
      BadRequestException,
    );
    expect(builder.skip).not.toHaveBeenCalled();
    expect(builder.orderBy).toHaveBeenCalledWith('p.dataOra', 'ASC');
  });

  it('lista: filtre repetate, căutare pe toți termenii, sortare și paginare', async () => {
    const result = await service.findAll(
      Object.assign(new QueryListaProgramariDto(), {
        medicId: [2, 9],
        status: ['anulata', 'efectuata'],
        animalId: 3,
        search: 'Rex Ion',
        page: 2,
        pageSize: 10,
        order: 'asc',
      }),
      user,
    );
    expect(builder.andWhere).toHaveBeenCalledWith('p.medicId IN (:...medicIds)', {
      medicIds: [2, 9],
    });
    expect(builder.andWhere).toHaveBeenCalledWith('p.status IN (:...statuses)', {
      statuses: ['anulata', 'efectuata'],
    });
    expect(builder.andWhere).toHaveBeenCalledWith('p.animalId = :animalId', { animalId: 3 });
    expect(builder.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('unaccent(lower(owner.nume))'),
      { search0: '%Rex%' },
    );
    expect(builder.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('unaccent(lower(p.motiv))'),
      { search1: '%Ion%' },
    );
    expect(builder.skip).toHaveBeenCalledWith(10);
    expect(builder.take).toHaveBeenCalledWith(10);
    expect(result).toMatchObject({ total: 1, page: 2, pageSize: 10 });
    await expect(
      service.findAll(Object.assign(new QueryListaProgramariDto(), { sort: 'motiv' }), user),
    ).rejects.toThrow(BadRequestException);
  });

  it('calendar: limite RO inclusive corecte în zilele trecerii DST', async () => {
    await service.calendar({ de: '2026-03-29', pana: '2026-03-29' }, user);
    expect(builder.andWhere).toHaveBeenCalledWith('p.dataOra >= :start', {
      start: new Date('2026-03-28T22:00:00Z'),
    });
    expect(builder.andWhere).toHaveBeenCalledWith('p.dataOra < :end', {
      end: new Date('2026-03-29T21:00:00Z'),
    });
    await service.calendar({ de: '2026-10-25', pana: '2026-10-25' }, user);
    expect(builder.andWhere).toHaveBeenCalledWith('p.dataOra < :end', {
      end: new Date('2026-10-25T22:00:00Z'),
    });
  });

  it('DTO: mapare strictă UTC, durată calculată, fără câmpuri interne, referințe nullable', () => {
    const dto = toProgramareDto({ ...value, consultatie: { id: 41 } });
    expect(dto).toEqual({
      id: 1,
      animalId: 3,
      animal: { id: 3, nume: 'Rex', specie: 'Câine' },
      proprietar: { id: 10, nume: 'Popescu', prenume: 'Ion', telefon: '0722222222' },
      medicId: 2,
      medic: { id: 2, nume: 'Pop', prenume: 'Ana' },
      dataOra: '2026-11-09T07:00:00.000Z',
      dataOraSfarsit: '2026-11-09T07:30:00.000Z',
      durataMin: 30,
      motiv: 'Control',
      status: 'programata',
      consultatieId: 41,
      creatDe: { id: 8, numeComplet: 'Recepție' },
      creatLa: '2026-11-08T10:00:00.000Z',
    });
    expect(toProgramareDto({ ...value, creatDe: null })).toMatchObject({
      creatDe: null,
      consultatieId: null,
    });
  });

  it('BR-10–13: intervalele libere sunt viitoare, pas 15 și fără suprapuneri half-open', async () => {
    const slots = await service.freeSlots({ medicId: 2, data: '2026-11-09', durataMin: 30 });
    expect(slots[0]).toEqual({
      start: '2026-11-09T07:30:00.000Z',
      sfarsit: '2026-11-09T08:00:00.000Z',
    });
    expect(slots[1].start).toBe('2026-11-09T07:45:00.000Z');
    expect(slots.at(-1)?.sfarsit).toBe('2026-11-09T15:00:00.000Z');
    expect(builder.andWhere).toHaveBeenCalledWith('p.status IN (:...statuses)', {
      statuses: ['programata', 'efectuata'],
    });
    jest.setSystemTime(new Date('2026-11-09T07:30:00Z'));
    const future = await service.freeSlots({ medicId: 2, data: '2026-11-09', durataMin: 30 });
    expect(future[0].start).toBe('2026-11-09T07:45:00.000Z');
  });

  it('BR-13: anulata/neprezentat sunt neocupate; interval alăturat este disponibil', async () => {
    builder.getMany.mockResolvedValue([]);
    const slots = await service.freeSlots({ medicId: 2, data: '2026-11-09', durataMin: 15 });
    expect(slots).toHaveLength(32);
    expect(slots[0].start).toBe('2026-11-09T07:00:00.000Z');
    expect(slots[1].start).toBe(slots[0].sfarsit);
  });

  it.each(['2026-11-06', '2026-11-14', '2026-11-15'])(
    'BR-10/12: intervalele libere pentru trecut/weekend %s sunt goale',
    async (data) => {
      await expect(service.freeSlots({ medicId: 2, data, durataMin: 30 })).resolves.toEqual([]);
      expect(builder.getMany).not.toHaveBeenCalled();
    },
  );

  it('BR-11/14: intervalele refuză medic inactiv înaintea duratei nevalide', async () => {
    medic.activ = false;
    await expect(
      service.freeSlots({ medicId: 2, data: '2026-11-09', durataMin: 1 }),
    ).rejects.toThrow(inactiveMessage);
    medic.activ = true;
    await expect(
      service.freeSlots({ medicId: 2, data: '2026-11-09', durataMin: 1 }),
    ).rejects.toThrow(slotMessage);
  });

  it.each([
    ['2026-03-30', '2026-03-30T06:00:00.000Z'],
    ['2026-10-26', '2026-10-26T07:00:00.000Z'],
  ])('intervale libere: păstrează data-only și fusul RO după DST %s', async (data, start) => {
    jest.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    builder.getMany.mockResolvedValue([]);
    const slots = await service.freeSlots({ medicId: 2, data, durataMin: 30 });
    expect(slots[0].start).toBe(start);
  });
});
