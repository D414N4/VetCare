import { BadRequestException } from '@nestjs/common';
import { Rol, type UtilizatorDto } from '@vetcare/shared';
import type { DataSource, EntityManager, EntityTarget, ObjectLiteral } from 'typeorm';
import { Animal } from '../animale/animal.entity';
import { Consultatie } from '../consultatii/consultatie.entity';
import { Medicament } from '../medicamente/medicament.entity';
import { Proprietar } from '../proprietari/proprietar.entity';
import { Vaccinare } from './vaccinare.entity';
import { VaccinariService } from './vaccinari.service';

const medic = { id: 3, rol: Rol.MEDIC, medicId: 2 } as UtilizatorDto;
const CLINICAL = 'Vaccinarea aparține unei consultații și se modifică din consultație.';

describe('VaccinariService', () => {
  let repos: Map<EntityTarget<ObjectLiteral>, Record<string, jest.Mock>>;
  let trace: string[];
  let query: jest.Mock;
  let service: VaccinariService;
  let vaccination: Vaccinare;
  let consultatie: Consultatie;

  function repository(name: string, value: () => unknown) {
    return {
      findOneBy: jest.fn(async () => value()),
      findOne: jest.fn(async () => {
        trace.push(name);
        return value();
      }),
      create: jest.fn((input: object) => input),
      save: jest.fn(async (input: object) => ({ id: 40, ...input })),
      delete: jest.fn(async () => ({ affected: 1 })),
    };
  }

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-10T08:00:00Z'));
    trace = [];
    vaccination = Object.assign(new Vaccinare(), {
      id: 40,
      consultatieId: null,
      dataAdministrarii: '2026-11-01',
      dataRapel: null,
    });
    consultatie = Object.assign(new Consultatie(), { id: 9, medicId: 2, inchisa: false });
    repos = new Map<EntityTarget<ObjectLiteral>, Record<string, jest.Mock>>([
      [Vaccinare, repository('vaccinare', () => vaccination)],
      [Consultatie, repository('consultatie', () => consultatie)],
      [Animal, repository('animal', () => ({ id: 3, proprietarId: 10, activ: true }))],
      [Proprietar, repository('proprietar', () => ({ id: 10, activ: true }))],
      [Medicament, repository('medicament', () => ({ id: 6, activ: true, esteVaccin: true }))],
    ]);
    query = jest.fn();
    const manager = {
      getRepository: (entity: EntityTarget<ObjectLiteral>) => repos.get(entity),
      query,
    } as unknown as EntityManager;
    const dataSource = {
      transaction: jest.fn(async (callback: (value: EntityManager) => Promise<unknown>) =>
        callback(manager),
      ),
    } as unknown as DataSource;
    service = new VaccinariService(dataSource);
    jest
      .spyOn(service as unknown as { load: () => Promise<unknown> }, 'load')
      .mockResolvedValue({ id: 40 });
  });

  afterEach(() => jest.useRealTimers());

  const external = { animalId: 3, medicamentId: 6, dataAdministrarii: '2026-11-10' };

  it('BR-33: vaccinarea externă nu are consultație și nu atinge stocul', async () => {
    await service.create(external);
    expect(repos.get(Vaccinare)!.create).toHaveBeenCalledWith(
      expect.objectContaining({ consultatieId: null, dataAdministrarii: '2026-11-10' }),
    );
    expect(query).not.toHaveBeenCalled();
    expect(trace).toEqual(['proprietar', 'animal', 'medicament']);
  });

  it('BR-33: data administrării externe nu poate fi în viitor (zi RO)', () => {
    expect(() => service.create({ ...external, dataAdministrarii: '2026-11-11' })).toThrow(
      BadRequestException,
    );
  });

  it('BR-32: rapelul extern trebuie să fie după data administrării', () => {
    expect(() => service.create({ ...external, dataRapel: '2026-11-10' })).toThrow(
      'Data rapelului trebuie să fie după data administrării.',
    );
  });

  it('BR-33: doar vaccinările externe se șterg din registru', async () => {
    vaccination.consultatieId = 9;
    await expect(service.remove(40)).rejects.toThrow(CLINICAL);
    vaccination.consultatieId = null;
    await service.remove(40);
    expect(repos.get(Vaccinare)!.delete).toHaveBeenCalledWith({ id: 40 });
  });

  it('BR-23/BR-24: metadatele clinice blochează consultația întâi și respectă închiderea', async () => {
    vaccination.consultatieId = 9;
    await service.update(40, { observatii: 'Lot verificat' }, medic);
    expect(trace).toEqual(['consultatie', 'vaccinare']);
    consultatie.inchisa = true;
    await expect(service.update(40, { observatii: 'x' }, medic)).rejects.toThrow(
      'Consultația este închisă.',
    );
  });

  it('BR-32: modificarea rapelului este validată față de data existentă', async () => {
    await expect(service.update(40, { dataRapel: '2026-10-31' }, medic)).rejects.toThrow(
      'Data rapelului trebuie să fie după data administrării.',
    );
  });
});
