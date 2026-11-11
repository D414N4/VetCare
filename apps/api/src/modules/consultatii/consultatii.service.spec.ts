import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { Rol, StatusProgramare, type ConsultatieDto, type UtilizatorDto } from '@vetcare/shared';
import type { DataSource, EntityManager, EntityTarget, ObjectLiteral } from 'typeorm';
import { Animal } from '../animale/animal.entity';
import { Factura } from '../facturi/factura.entity';
import { Medic } from '../medici/medic.entity';
import { Medicament } from '../medicamente/medicament.entity';
import { Programare } from '../programari/programare.entity';
import { Proprietar } from '../proprietari/proprietar.entity';
import { Serviciu } from '../servicii/serviciu.entity';
import { Vaccinare } from '../vaccinari/vaccinare.entity';
import { Consultatie } from './consultatie.entity';
import { ConsultatiiService } from './consultatii.service';
import { Prescriptie } from './prescriptie.entity';
import { ServiciuPrestat } from './serviciu-prestat.entity';

const admin = { id: 1, rol: Rol.ADMIN, medicId: null } as UtilizatorDto;
const medic = { id: 3, rol: Rol.MEDIC, medicId: 2 } as UtilizatorDto;
const otherMedic = { id: 4, rol: Rol.MEDIC, medicId: 5 } as UtilizatorDto;
const receptie = { id: 5, rol: Rol.RECEPTIE, medicId: null } as UtilizatorDto;
const FUTURE =
  'Consultația se poate deschide doar pentru o programare activă din ziua curentă sau anterioară.';

type Repo = {
  findOne: jest.Mock;
  findOneBy: jest.Mock;
  existsBy: jest.Mock;
  create: jest.Mock;
  save: jest.Mock;
  delete: jest.Mock;
  createQueryBuilder: jest.Mock;
};

describe('ConsultatiiService', () => {
  let repos: Map<EntityTarget<ObjectLiteral>, Repo>;
  let query: jest.Mock;
  let trace: string[];
  let service: ConsultatiiService;
  let consultatie: Consultatie;
  let invoiceExists: boolean;

  function repo(entity: EntityTarget<ObjectLiteral>, name: string): Repo {
    const value: Repo = {
      findOne: jest.fn(async () => {
        trace.push(name);
        return null;
      }),
      findOneBy: jest.fn(async () => null),
      existsBy: jest.fn(async () => false),
      create: jest.fn((input: object) => input),
      save: jest.fn(async (input: object) => ({ id: 77, ...input })),
      delete: jest.fn(async () => ({ affected: 1 })),
      createQueryBuilder: jest.fn(() => ({
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getExists: jest.fn(async () => invoiceExists),
      })),
    };
    repos.set(entity, value);
    return value;
  }

  function lockReturning(target: Repo, name: string, result: () => unknown) {
    target.findOne.mockImplementation(async () => {
      trace.push(name);
      return result();
    });
  }

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-10T08:00:00Z'));
    trace = [];
    invoiceExists = false;
    repos = new Map();
    for (const [entity, name] of [
      [Consultatie, 'consultatie'],
      [Programare, 'programare'],
      [Animal, 'animal'],
      [Proprietar, 'proprietar'],
      [Medic, 'medic'],
      [Medicament, 'medicament'],
      [Serviciu, 'serviciu'],
      [ServiciuPrestat, 'serviciuPrestat'],
      [Prescriptie, 'prescriptie'],
      [Vaccinare, 'vaccinare'],
      [Factura, 'factura'],
    ] as const)
      repo(entity, name);
    consultatie = Object.assign(new Consultatie(), {
      id: 9,
      animalId: 3,
      medicId: 2,
      inchisa: false,
      diagnostic: null,
      dataOra: new Date('2026-03-28T22:30:00Z'),
    });
    lockReturning(repos.get(Consultatie)!, 'consultatie', () => consultatie);
    const animal = Object.assign(new Animal(), { id: 3, proprietarId: 10, activ: true });
    repos.get(Animal)!.findOneBy.mockResolvedValue(animal);
    lockReturning(repos.get(Animal)!, 'animal', () => animal);
    lockReturning(repos.get(Proprietar)!, 'proprietar', () =>
      Object.assign(new Proprietar(), { id: 10, activ: true }),
    );
    lockReturning(repos.get(Medic)!, 'medic', () =>
      Object.assign(new Medic(), { id: 2, activ: true }),
    );
    query = jest.fn(async (sql: string) => {
      trace.push(sql.includes('stoc_curent -') ? 'debit' : 'credit');
      return [[{ stoc_curent: '1' }], 1];
    });
    const manager = {
      getRepository: (entity: EntityTarget<ObjectLiteral>) => repos.get(entity),
      query,
    } as unknown as EntityManager;
    const dataSource = {
      transaction: jest.fn(async (...args: unknown[]) => {
        const callback = args[args.length - 1] as (value: EntityManager) => Promise<unknown>;
        return callback(manager);
      }),
    } as unknown as DataSource;
    service = new ConsultatiiService(dataSource);
    jest.spyOn(service, 'findOne').mockResolvedValue({ id: 9 } as ConsultatieDto);
  });

  afterEach(() => jest.useRealTimers());

  function appointment(overrides: Partial<Programare> = {}) {
    const value = Object.assign(new Programare(), {
      id: 4,
      animalId: 3,
      medicId: 2,
      status: StatusProgramare.PROGRAMATA,
      dataOra: new Date('2026-11-10T15:00:00Z'),
      ...overrides,
    });
    repos.get(Programare)!.findOneBy.mockResolvedValue(value);
    lockReturning(repos.get(Programare)!, 'programare', () => value);
    return value;
  }

  it('BR-20: deschide din programarea de azi, preia animalul și medicul și o marchează efectuată', async () => {
    const value = appointment();
    await service.create({ programareId: 4 }, medic);
    expect(value.status).toBe(StatusProgramare.EFECTUATA);
    expect(repos.get(Consultatie)!.create).toHaveBeenCalledWith({
      programareId: 4,
      animalId: 3,
      medicId: 2,
    });
    expect(trace).toEqual(['proprietar', 'animal', 'medic', 'programare']);
  });

  it('BR-20: refuză programarea viitoare sau inactivă cu mesajul exact', async () => {
    appointment({ dataOra: new Date('2026-11-11T08:00:00Z') });
    await expect(service.create({ programareId: 4 }, admin)).rejects.toThrow(FUTURE);
    appointment({ status: StatusProgramare.ANULATA });
    await expect(service.create({ programareId: 4 }, admin)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(repos.get(Consultatie)!.save).not.toHaveBeenCalled();
  });

  it('BR-20: medicul deschide doar programările proprii (403)', async () => {
    appointment();
    await expect(service.create({ programareId: 4 }, otherMedic)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(() => service.create({ programareId: 4 }, receptie)).toThrow(ForbiddenException);
  });

  it('BR-20: programarea mutată concurent la alt medic dă 403 medicului, iar adminului 409', async () => {
    const snapshot = appointment();
    const moved = Object.assign(new Programare(), { ...snapshot, medicId: 6 });
    lockReturning(repos.get(Programare)!, 'programare', () => moved);
    await expect(service.create({ programareId: 4 }, medic)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(service.create({ programareId: 4 }, admin)).rejects.toThrow(
      'Asocierile programării s-au schimbat între timp.',
    );
    expect(repos.get(Consultatie)!.save).not.toHaveBeenCalled();
  });

  it('BR-22: refuză a doua consultație pentru aceeași programare', async () => {
    appointment();
    repos.get(Consultatie)!.existsBy.mockResolvedValue(true);
    await expect(service.create({ programareId: 4 }, admin)).rejects.toThrow(
      'Programarea are deja o consultație.',
    );
  });

  it('BR-21: urgența medicului folosește medicul propriu, adminul trebuie să aleagă medicul', async () => {
    await service.create({ animalId: 3, medicId: 99 }, medic);
    expect(repos.get(Consultatie)!.create).toHaveBeenCalledWith({
      programareId: null,
      animalId: 3,
      medicId: 2,
    });
    await expect(service.create({ animalId: 3 }, admin)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('BR-21: refuză animal sau medic inactiv', async () => {
    lockReturning(repos.get(Medic)!, 'medic', () =>
      Object.assign(new Medic(), { id: 2, activ: false }),
    );
    await expect(service.create({ animalId: 3, medicId: 2 }, admin)).rejects.toThrow(
      'Animalul sau medicul selectat este inactiv.',
    );
  });

  it('BR-23: alt medic nu poate modifica consultația', async () => {
    await expect(service.update(9, { diagnostic: 'x' }, otherMedic)).rejects.toThrow(
      'Puteți modifica doar consultațiile proprii.',
    );
  });

  it('BR-24: consultația închisă nu acceptă date clinice sau linii', async () => {
    consultatie.inchisa = true;
    await expect(service.update(9, { diagnostic: 'x' }, medic)).rejects.toThrow(
      'Consultația este închisă.',
    );
    await expect(service.addServiciu(9, { serviciuId: 1, cantitate: 1 }, medic)).rejects.toThrow(
      'Consultația este închisă.',
    );
    await expect(service.removePrescriptie(9, 1, medic)).rejects.toBeInstanceOf(ConflictException);
  });

  it('BR-25: închiderea cere diagnostic și cel puțin un serviciu', async () => {
    const message =
      'Completați diagnosticul și adăugați cel puțin un serviciu înainte de închidere.';
    repos.get(ServiciuPrestat)!.existsBy.mockResolvedValue(true);
    await expect(service.close(9, medic)).rejects.toThrow(message);
    consultatie.diagnostic = 'Otită';
    repos.get(ServiciuPrestat)!.existsBy.mockResolvedValue(false);
    await expect(service.close(9, medic)).rejects.toThrow(message);
    repos.get(ServiciuPrestat)!.existsBy.mockResolvedValue(true);
    await service.close(9, medic);
    expect(consultatie.inchisa).toBe(true);
    expect(consultatie.dataInchiderii).toEqual(new Date('2026-11-10T08:00:00Z'));
  });

  it('BR-26: redeschiderea este refuzată cu factură activă și golește data închiderii altfel', async () => {
    Object.assign(consultatie, { inchisa: true, dataInchiderii: new Date() });
    invoiceExists = true;
    await expect(service.reopen(9, medic)).rejects.toThrow(
      'Consultația are o factură activă. Factura trebuie anulată înainte de redeschidere.',
    );
    invoiceExists = false;
    await service.reopen(9, medic);
    expect(consultatie).toMatchObject({ inchisa: false, dataInchiderii: null });
  });

  it('BR-27: îngheață prețul serviciului și refuză serviciul inactiv', async () => {
    const serviciu = { id: 1, pret: 120.5, activ: true };
    repos.get(Serviciu)!.findOne.mockResolvedValue(serviciu);
    await service.addServiciu(9, { serviciuId: 1, cantitate: 2 }, medic);
    expect(repos.get(ServiciuPrestat)!.create).toHaveBeenCalledWith({
      consultatieId: 9,
      serviciuId: 1,
      cantitate: 2,
      pretAplicat: 120.5,
    });
    serviciu.activ = false;
    await expect(service.addServiciu(9, { serviciuId: 1, cantitate: 1 }, medic)).rejects.toThrow(
      'Serviciul sau medicamentul selectat este inactiv.',
    );
  });

  it('BR-28: același serviciu nu se adaugă de două ori', async () => {
    repos.get(ServiciuPrestat)!.existsBy.mockResolvedValue(true);
    await expect(
      service.addServiciu(9, { serviciuId: 1, cantitate: 1 }, medic),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  function medicine(overrides: Partial<Medicament> = {}) {
    const value = Object.assign(new Medicament(), {
      id: 6,
      denumire: 'Meloxicam',
      unitateMasura: 'ml',
      pretUnitar: 20.15,
      stocCurent: 9.5,
      activ: true,
      esteVaccin: false,
      ...overrides,
    });
    lockReturning(repos.get(Medicament)!, 'medicament', () => value);
    return value;
  }

  const prescription = { medicamentId: 6, cantitate: 0.5, doza: '1 ml', eliberat: true };

  it('BR-29: eliberarea scade stocul atomic după lock-ul consultației și îngheață prețul', async () => {
    medicine();
    await service.addPrescriptie(9, prescription, medic);
    expect(trace).toEqual(['consultatie', 'medicament', 'debit']);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('stoc_curent >= $1::numeric'),
      [0.5, 6],
    );
    expect(repos.get(Prescriptie)!.create).toHaveBeenCalledWith(
      expect.objectContaining({ pretAplicat: 20.15, eliberat: true }),
    );
  });

  it('BR-29: rețeta neeliberată nu atinge stocul', async () => {
    medicine();
    await service.addPrescriptie(9, { ...prescription, eliberat: false }, medic);
    expect(query).not.toHaveBeenCalled();
  });

  it('BR-29: stoc insuficient produce 409 cu stocul disponibil în format românesc', async () => {
    medicine();
    query.mockResolvedValue([[], 0]);
    await expect(
      service.addPrescriptie(9, { ...prescription, cantitate: 10 }, medic),
    ).rejects.toThrow('Stoc insuficient pentru Meloxicam: disponibil 9,5 ml.');
    expect(repos.get(Prescriptie)!.save).not.toHaveBeenCalled();
  });

  it('BR-29: ștergerea prescripției eliberate readaugă cantitatea o singură dată', async () => {
    medicine();
    lockReturning(repos.get(Prescriptie)!, 'prescriptie', () => ({
      id: 1,
      medicamentId: 6,
      cantitate: 0.5,
      eliberat: true,
    }));
    await service.removePrescriptie(9, 1, medic);
    expect(trace).toEqual(['consultatie', 'prescriptie', 'medicament', 'credit']);
    expect(query).toHaveBeenCalledTimes(1);
    expect(repos.get(Prescriptie)!.delete).toHaveBeenCalledWith({ id: 1 });
  });

  it('BR-30: vaccinurile nu se adaugă ca prescripții', async () => {
    medicine({ esteVaccin: true });
    await expect(service.addPrescriptie(9, prescription, medic)).rejects.toThrow(
      'Vaccinurile se înregistrează în secțiunea Vaccinări.',
    );
    expect(query).not.toHaveBeenCalled();
  });

  it('BR-31: vaccinarea folosește ziua RO a consultației, scade 1 și blochează pacientul înaintea vaccinului', async () => {
    medicine({ esteVaccin: true });
    await service.addVaccinare(9, { medicamentId: 6, dataRapel: '2027-03-29' }, medic);
    expect(trace).toEqual(['consultatie', 'proprietar', 'animal', 'medicament', 'debit']);
    expect(query).toHaveBeenCalledWith(expect.any(String), [1, 6]);
    expect(repos.get(Vaccinare)!.create).toHaveBeenCalledWith(
      expect.objectContaining({ consultatieId: 9, animalId: 3, dataAdministrarii: '2026-03-29' }),
    );
  });

  it('BR-31: refuză un medicament care nu este vaccin și rapelul nevalid', async () => {
    medicine();
    await expect(service.addVaccinare(9, { medicamentId: 6 }, medic)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      service.addVaccinare(9, { medicamentId: 6, dataRapel: '2026-03-29' }, medic),
    ).rejects.toThrow('Data rapelului trebuie să fie după data administrării.');
  });

  it('BR-31: ștergerea vaccinării readaugă o doză', async () => {
    medicine({ esteVaccin: true });
    lockReturning(repos.get(Vaccinare)!, 'vaccinare', () => ({ id: 2, medicamentId: 6 }));
    await service.removeVaccinare(9, 2, medic);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('stoc_curent + $1::numeric'),
      [1, 6],
    );
  });

  it('citirea folosește un singur snapshot REPEATABLE READ, read-only', async () => {
    const transaction = (service as unknown as { dataSource: { transaction: jest.Mock } })
      .dataSource.transaction;
    await service.get(9, receptie);
    expect(transaction).toHaveBeenCalledWith('REPEATABLE READ', expect.any(Function));
    expect(query).toHaveBeenCalledWith('SET TRANSACTION READ ONLY');
  });
});
