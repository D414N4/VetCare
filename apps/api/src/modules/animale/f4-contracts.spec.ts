import { type Type } from '@nestjs/common';
import { HTTP_CODE_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { Rol } from '@vetcare/shared';
import { createValidationPipe } from '../../common/validation';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { CreateProprietarDto } from '../proprietari/dto/create-proprietar.dto';
import { UpdateProprietarDto } from '../proprietari/dto/update-proprietar.dto';
import {
  QueryOptiuniProprietariDto,
  QueryProprietariDto,
} from '../proprietari/dto/query-proprietari.dto';
import { ProprietariController } from '../proprietari/proprietari.controller';
import { AnimaleController } from './animale.controller';
import { CreateAnimalDto } from './dto/create-animal.dto';
import { UpdateAnimalDto } from './dto/update-animal.dto';
import { QueryAnimaleDto, QueryOptiuniAnimaleDto } from './dto/query-animale.dto';

function validateDto<T>(
  metatype: Type<T>,
  value: unknown,
  type: 'body' | 'query' = 'body',
): Promise<T> {
  return createValidationPipe().transform(value, { metatype, type });
}

const ownerBody = () => ({ nume: 'Popescu', prenume: 'Ion', telefon: '0722123456' });
const animalBody = () => ({ proprietarId: 8, specieId: 1, nume: 'R', sex: 'M' });

describe('Contracte F4: validări proprietari', () => {
  it('taie spațiile, normalizează telefonul/emailul și câmpurile opționale goale', async () => {
    expect(
      await validateDto(CreateProprietarDto, {
        nume: ' Popescu ',
        prenume: ' Ion ',
        telefon: ' +40 722 123 456 ',
        email: ' ION@EXAMPLE.RO ',
        adresa: ' ',
        observatii: '\n',
      }),
    ).toMatchObject({
      nume: 'Popescu',
      prenume: 'Ion',
      telefon: '+40722123456',
      email: 'ion@example.ro',
      adresa: null,
      observatii: null,
    });
  });

  it.each([
    ['nume', 'A'],
    ['nume', 'A'.repeat(61)],
    ['nume', null],
    ['prenume', ' '],
    ['prenume', 'A'.repeat(61)],
    ['prenume', 12],
    ['telefon', ''],
    ['telefon', null],
    ['telefon', '123456789'],
    ['telefon', '1'.repeat(16)],
    ['telefon', '0722-123-456'],
    ['email', 'invalid'],
    ['email', `${'a'.repeat(115)}@x.ro`],
    ['adresa', 'a'.repeat(256)],
    ['observatii', 'a'.repeat(2001)],
  ])('refuză %s invalid (%p) cu formatul de eroare standard', async (field, value) => {
    await expect(
      validateDto(CreateProprietarDto, { ...ownerBody(), [field]: value }),
    ).rejects.toMatchObject({
      response: {
        statusCode: 400,
        message: 'Datele trimise nu sunt valide.',
        error: 'Bad Request',
        errors: { [field]: expect.any(String) },
      },
    });
  });

  it('nu acceptă activ la creare, ci numai la modificare', async () => {
    await expect(
      validateDto(CreateProprietarDto, { ...ownerBody(), activ: true }),
    ).rejects.toMatchObject({ response: { errors: { activ: 'Câmpul activ nu este permis.' } } });
    expect(await validateDto(UpdateProprietarDto, { activ: false })).toMatchObject({
      activ: false,
    });
  });

  it.each(['nume', 'prenume', 'telefon', 'activ'])(
    'PATCH nu acceptă null pentru %s',
    async (field) => {
      await expect(validateDto(UpdateProprietarDto, { [field]: null })).rejects.toMatchObject({
        response: { errors: { [field]: expect.any(String) } },
      });
    },
  );

  it('PATCH este parțial, permite null pentru texte opționale, nu coerciții pentru boolean', async () => {
    expect(await validateDto(UpdateProprietarDto, {})).toEqual({});
    expect(await validateDto(UpdateProprietarDto, { email: '', observatii: null })).toMatchObject({
      email: null,
      observatii: null,
    });
    await expect(validateDto(UpdateProprietarDto, { activ: 'false' })).rejects.toMatchObject({
      response: { errors: { activ: expect.any(String) } },
    });
  });
});

describe('Contracte F4: validări animale', () => {
  it('BR-01: numele animalului poate avea un singur caracter și API permite activ', async () => {
    expect(
      await validateDto(CreateAnimalDto, {
        ...animalBody(),
        nume: ' R ',
        activ: false,
        sterilizat: true,
      }),
    ).toMatchObject({ nume: 'R', activ: false, sterilizat: true });
  });

  it.each([
    ['proprietarId', null],
    ['proprietarId', 0],
    ['proprietarId', '8'],
    ['specieId', 1.5],
    ['specieId', -1],
    ['nume', ''],
    ['nume', ' '.repeat(2)],
    ['nume', 'R'.repeat(61)],
    ['rasa', 'a'.repeat(81)],
    ['culoare', 'a'.repeat(61)],
    ['sex', 'X'],
    ['sex', null],
    ['observatii', 'a'.repeat(2001)],
    ['activ', null],
    ['activ', 'true'],
    ['sterilizat', null],
    ['sterilizat', 1],
  ])('refuză %s invalid (%p)', async (field, value) => {
    await expect(
      validateDto(CreateAnimalDto, { ...animalBody(), [field]: value }),
    ).rejects.toMatchObject({ response: { errors: { [field]: expect.any(String) } } });
  });

  it.each([
    '12345678901234',
    '1234567890123456',
    '12345678901234a',
    123456789012345,
    '１２３４５６７８９０１２３４５',
  ])('BR-02: microcipul trebuie să conțină exact 15 cifre ASCII (%p)', async (microcip) => {
    await expect(validateDto(CreateAnimalDto, { ...animalBody(), microcip })).rejects.toMatchObject(
      {
        response: { errors: { microcip: 'Microcipul trebuie să aibă exact 15 cifre.' } },
      },
    );
  });

  it('BR-02: microcipul gol devine null și 15 cifre rămân text, inclusiv zerourile inițiale', async () => {
    expect(await validateDto(CreateAnimalDto, { ...animalBody(), microcip: '  ' })).toMatchObject({
      microcip: null,
    });
    expect(await validateDto(UpdateAnimalDto, { microcip: ' 001234567890123 ' })).toMatchObject({
      microcip: '001234567890123',
    });
  });

  it.each([
    '2026-02-30',
    '2025-02-29',
    '2026-1-01',
    '2026-01-1',
    '2026-01-01T00:00:00Z',
    '01.01.2026',
    123,
  ])('BR-03: refuză data necalendaristică/non-date-only (%p)', async (dataNasterii) => {
    await expect(
      validateDto(CreateAnimalDto, { ...animalBody(), dataNasterii }),
    ).rejects.toMatchObject({ response: { errors: { dataNasterii: expect.any(String) } } });
  });

  it('BR-03: acceptă ziua bisectă ca text, golește datele opționale și nu convertește în Date', async () => {
    const result = await validateDto(CreateAnimalDto, {
      ...animalBody(),
      dataNasterii: ' 2024-02-29 ',
      rasa: '',
      culoare: ' ',
      observatii: '',
    });
    expect(result.dataNasterii).toBe('2024-02-29');
    expect(result).toMatchObject({ rasa: null, culoare: null, observatii: null });
    expect(await validateDto(UpdateAnimalDto, { dataNasterii: '' })).toMatchObject({
      dataNasterii: null,
    });
  });

  it.each(['proprietarId', 'specieId', 'nume', 'sex', 'activ', 'sterilizat'])(
    'PATCH animal refuză null pentru %s, dar permite omiterea',
    async (field) => {
      expect(await validateDto(UpdateAnimalDto, {})).toEqual({});
      await expect(validateDto(UpdateAnimalDto, { [field]: null })).rejects.toMatchObject({
        response: { errors: { [field]: expect.any(String) } },
      });
    },
  );
});

describe('Contracte F4: query și autorizare', () => {
  it.each([QueryOptiuniProprietariDto, QueryOptiuniAnimaleDto])(
    'BR-06: opțiunile %p cer minim 2 caractere după trim și nu acceptă parametri suplimentari',
    async (dto) => {
      for (const search of [undefined, null, '', ' A ']) {
        await expect(validateDto(dto, { search }, 'query')).rejects.toMatchObject({
          response: { errors: { search: expect.any(String) } },
        });
      }
      expect(await validateDto(dto, { search: ' Po ' }, 'query')).toMatchObject({ search: 'Po' });
      await expect(
        validateDto(dto, { search: 'Pop', activ: 'toate' }, 'query'),
      ).rejects.toMatchObject({ response: { errors: { activ: expect.any(String) } } });
    },
  );

  it('BR-06: query-uri paginate au implicit active și acceptă conversii numerice explicite', async () => {
    expect(await validateDto(QueryProprietariDto, {}, 'query')).toMatchObject({
      page: 1,
      pageSize: 20,
      activ: 'true',
    });
    expect(
      await validateDto(
        QueryAnimaleDto,
        {
          page: '2',
          pageSize: '100',
          specieId: '1',
          proprietarId: '8',
          activ: 'toate',
        },
        'query',
      ),
    ).toMatchObject({ page: 2, pageSize: 100, specieId: 1, proprietarId: 8, activ: 'toate' });
  });

  it.each([
    ['page', '0'],
    ['pageSize', '101'],
    ['pageSize', '1.5'],
    ['specieId', 'no'],
    ['proprietarId', '-1'],
    ['activ', 'yes'],
    ['order', 'DESC'],
  ])('respinge filtrul invalid %s=%s', async (field, value) => {
    await expect(validateDto(QueryAnimaleDto, { [field]: value }, 'query')).rejects.toMatchObject({
      response: { errors: { [field]: expect.any(String) } },
    });
  });

  it.each([ProprietariController, AnimaleController])(
    'rolurile %p sunt A/R/M pentru citire, numai A/R pentru scriere; DELETE răspunde 204',
    (controller) => {
      const reflector = new Reflector();
      expect(reflector.get(ROLES_KEY, controller)).toEqual([Rol.ADMIN, Rol.RECEPTIE, Rol.MEDIC]);
      for (const method of ['create', 'update', 'remove'] as const) {
        expect(reflector.get(ROLES_KEY, controller.prototype[method])).toEqual([
          Rol.ADMIN,
          Rol.RECEPTIE,
        ]);
      }
      expect(reflector.get(HTTP_CODE_METADATA, controller.prototype.remove)).toBe(204);
      expect(reflector.get(PATH_METADATA, controller.prototype.options)).toBe('optiuni');
      expect(reflector.get(PATH_METADATA, controller.prototype.findOne)).toBe(':id');
      const methods = Object.getOwnPropertyNames(controller.prototype);
      expect(methods.indexOf('options')).toBeLessThan(methods.indexOf('findOne'));
    },
  );
});
