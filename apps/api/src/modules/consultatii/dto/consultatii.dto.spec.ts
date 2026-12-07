import { BadRequestException, type Type } from '@nestjs/common';
import { createValidationPipe } from '../../../common/validation';
import { CreateVaccinareDto, QueryVaccinariDto } from '../../vaccinari/dto/vaccinari.dto';
import {
  AddPrescriptieDto,
  AddServiciuDto,
  AddVaccinareDto,
  CreateConsultatieDto,
  QueryConsultatiiDto,
  UpdateConsultatieDto,
  UpdatePrescriptieDto,
  UpdateServiciuPrestatDto,
  VaccinareFieldsDto,
} from './consultatii.dto';

const validate = (metatype: Type<unknown>, value: unknown, type: 'body' | 'query' = 'body') =>
  createValidationPipe().transform(value, { type, metatype });
const prescription = { medicamentId: 1, cantitate: 0.5, doza: '1 ml', eliberat: true };

describe('DTO-uri clinice F6', () => {
  it.each([
    ['BR-20', CreateConsultatieDto, { programareId: null }],
    ['BR-20', CreateConsultatieDto, { programareId: 2147483648 }],
    ['BR-21', CreateConsultatieDto, { animalId: '1' }],
    ['BR-21', CreateConsultatieDto, { medicId: null }],
    ['BR-28', AddServiciuDto, { serviciuId: 1, cantitate: null }],
    ['BR-28', AddServiciuDto, { serviciuId: 1, cantitate: 100 }],
    ['BR-28', AddServiciuDto, { serviciuId: 1, cantitate: 0 }],
    ['BR-28', UpdateServiciuPrestatDto, {}],
    ['BR-28', UpdateServiciuPrestatDto, { cantitate: 1.5 }],
    ['BR-29', AddPrescriptieDto, { ...prescription, cantitate: 0 }],
    ['BR-29', AddPrescriptieDto, { ...prescription, cantitate: 1000.01 }],
    ['BR-29', AddPrescriptieDto, { ...prescription, cantitate: 0.001 }],
    ['BR-29', AddPrescriptieDto, { ...prescription, eliberat: null }],
    ['BR-29', AddPrescriptieDto, { ...prescription, eliberat: 'true' }],
    ['BR-29', AddPrescriptieDto, { ...prescription, doza: 'a' }],
    ['BR-29', AddPrescriptieDto, { ...prescription, doza: 'a'.repeat(101) }],
    ['BR-29', AddPrescriptieDto, { ...prescription, durataZile: 0 }],
    ['BR-29', AddPrescriptieDto, { ...prescription, durataZile: 366 }],
    ['BR-29', AddPrescriptieDto, { ...prescription, instructiuni: 'a'.repeat(1001) }],
    ['BR-29', UpdatePrescriptieDto, { doza: null }],
    ['BR-29', UpdatePrescriptieDto, { cantitate: 2 }],
    ['BR-29', UpdatePrescriptieDto, { eliberat: false }],
    ['BR-32', AddVaccinareDto, { medicamentId: 1, dataRapel: '2026-02-29' }],
    ['BR-32', VaccinareFieldsDto, { dataRapel: '2026-11-10T00:00:00Z' }],
    [
      'BR-33',
      CreateVaccinareDto,
      { animalId: 1, medicamentId: 1, dataAdministrarii: '2026-11-10', consultatieId: 1 },
    ],
    [
      'BR-33',
      CreateVaccinareDto,
      { animalId: 1, medicamentId: 1, dataAdministrarii: '2026-02-30' },
    ],
    ['BR-33', VaccinareFieldsDto, { serieLot: 'a'.repeat(51) }],
    ['BR-33', VaccinareFieldsDto, { observatii: 'a'.repeat(256) }],
    ['BR-35', UpdateConsultatieDto, { greutateKg: 0 }],
    ['BR-35', UpdateConsultatieDto, { greutateKg: 200.01 }],
    ['BR-35', UpdateConsultatieDto, { greutateKg: '12' }],
    ['BR-35', UpdateConsultatieDto, { temperatura: 29.9 }],
    ['BR-35', UpdateConsultatieDto, { temperatura: 45.1 }],
    ['BR-35', UpdateConsultatieDto, { temperatura: 38.55 }],
    ['BR-24', UpdateConsultatieDto, { diagnostic: 'a'.repeat(5001) }],
    ['BR-24', UpdateConsultatieDto, { anamneza: 2 }],
    ['BR-24', UpdateConsultatieDto, { recomandari: 'a'.repeat(5001) }],
    ['BR-24', UpdateConsultatieDto, { inchisa: false }],
    ['BR-20', CreateConsultatieDto, { programareId: 1, dataOra: '2026-11-10T00:00:00Z' }],
  ] as const)('%s: respinge payload invalid %j %j', async (_br, type, value) => {
    await expect(validate(type, value)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('BR-28: cantitatea implicită este 1 și limita 99 este acceptată', async () => {
    await expect(validate(AddServiciuDto, { serviciuId: 1 })).resolves.toMatchObject({
      cantitate: 1,
    });
    await expect(validate(UpdateServiciuPrestatDto, { cantitate: 99 })).resolves.toMatchObject({
      cantitate: 99,
    });
  });

  it('BR-29: permite limitele și golirea opționalelor, dar păstrează doza obligatorie', async () => {
    await expect(
      validate(AddPrescriptieDto, {
        ...prescription,
        cantitate: 1000,
        durataZile: 365,
        instructiuni: '  ',
      }),
    ).resolves.toMatchObject({ cantitate: 1000, durataZile: 365, instructiuni: null });
    await expect(
      validate(UpdatePrescriptieDto, { durataZile: null, instructiuni: null }),
    ).resolves.toMatchObject({ durataZile: null });
  });

  it('BR-35: permite limitele și null, taie textele și transformă textul gol în null', async () => {
    await expect(
      validate(UpdateConsultatieDto, {
        greutateKg: 200,
        temperatura: 45,
        diagnostic: '  gripă  ',
        anamneza: ' ',
      }),
    ).resolves.toMatchObject({ diagnostic: 'gripă', anamneza: null });
    await expect(
      validate(UpdateConsultatieDto, { greutateKg: null, temperatura: null }),
    ).resolves.toMatchObject({ greutateKg: null });
    await expect(
      validate(UpdateConsultatieDto, { greutateKg: 0.01, temperatura: 30 }),
    ).resolves.toMatchObject({ temperatura: 30 });
  });

  it('BR-32: date-only inclusiv zi bisectă, null și limitele de text', async () => {
    await expect(
      validate(VaccinareFieldsDto, {
        dataRapel: '2028-02-29',
        serieLot: 'x'.repeat(50),
        observatii: 'x'.repeat(255),
      }),
    ).resolves.toBeDefined();
    await expect(
      validate(VaccinareFieldsDto, { dataRapel: null, serieLot: ' ' }),
    ).resolves.toMatchObject({ dataRapel: null, serieLot: null });
  });

  it.each([
    [QueryConsultatiiDto, { inchisa: 'toate' }],
    [QueryConsultatiiDto, { facturata: '1' }],
    [QueryConsultatiiDto, { medicId: '1,2' }],
    [QueryVaccinariDto, { externa: 'toate' }],
    [QueryVaccinariDto, { medicamentId: '0' }],
    [QueryVaccinariDto, { de: '2026-02-29' }],
    [QueryVaccinariDto, { pageSize: '101' }],
  ] as const)('BR-20/BR-33: validează strict filtrele %j %j', async (type, value) => {
    await expect(validate(type, value, 'query')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('BR-20/BR-33: transformă ID-urile de query și acceptă intervale lungi pe liste', async () => {
    await expect(
      validate(
        QueryConsultatiiDto,
        { animalId: '2', de: '2025-01-01', pana: '2026-11-10' },
        'query',
      ),
    ).resolves.toMatchObject({ animalId: 2, page: 1, pageSize: 20 });
  });
});
