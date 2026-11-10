import { BadRequestException, type Type } from '@nestjs/common';
import { HTTP_CODE_METADATA, METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Rol } from '@vetcare/shared';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { createValidationPipe } from '../../common/validation';
import { CreateProgramareDto } from './dto/create-programare.dto';
import {
  QueryCalendarDto,
  QueryIntervaleLibereDto,
  QueryListaProgramariDto,
} from './dto/query-programari.dto';
import { UpdateProgramareDto } from './dto/update-programare.dto';
import { ProgramariController } from './programari.controller';

const validBody = {
  animalId: 3,
  medicId: 2,
  dataOra: '2026-11-09T09:00:00+02:00',
  durataMin: 30,
  motiv: 'Control',
};

function validate(metatype: Type<object>, input: unknown, type: 'body' | 'query' = 'body') {
  return createValidationPipe().transform(input, { metatype, type }) as Promise<object>;
}

describe('Programări: validarea câmpurilor înaintea BR-10–14', () => {
  it('normalizează motiv/dataOra și păstrează offsetul explicit pentru serviciu', async () => {
    const result = await validate(CreateProgramareDto, {
      ...validBody,
      motiv: '  Control  ',
      dataOra: ' 2026-11-09T09:00:00+02:00 ',
    });
    expect(result).toMatchObject(validBody);
  });

  it.each([
    { motiv: 'ab' },
    { motiv: ' '.repeat(5) },
    { motiv: 'x'.repeat(256) },
    { motiv: 123 },
    { dataOra: '2026-11-09' },
    { dataOra: '2026-11-09T09:00:00' },
    { dataOra: '2026-02-30T09:00:00Z' },
    { dataOra: 'greșit' },
    { durataMin: '30' },
    { durataMin: null },
    { durataMin: true },
    { medicId: '2' },
    { animalId: 0 },
  ])('refuză câmpuri primitive sau format invalid %j', async (changes) => {
    await expect(validate(CreateProgramareDto, { ...validBody, ...changes })).rejects.toThrow(
      BadRequestException,
    );
  });

  it.each([0, 14, 255, -30, 15.5])(
    'BR-11: durata %i ajunge în serviciu, fără mesaje DTO care ascund regula',
    async (durataMin) => {
      await expect(
        validate(CreateProgramareDto, { ...validBody, durataMin }),
      ).resolves.toHaveProperty('durataMin', durataMin);
      await expect(validate(UpdateProgramareDto, { durataMin })).resolves.toHaveProperty(
        'durataMin',
        durataMin,
      );
    },
  );

  it.each(['2026-11-09T09:00Z', '2026-11-09T09:00:00.001+02:00'])(
    'acceptă ISO explicit și lasă BR-11 să verifice secunde/milisecunde %s',
    async (dataOra) => {
      await expect(
        validate(CreateProgramareDto, { ...validBody, dataOra }),
      ).resolves.toHaveProperty('dataOra', dataOra);
    },
  );

  it('PATCH parțial permite doar cele patru câmpuri; status/animal/creator sunt interzise', async () => {
    await expect(validate(UpdateProgramareDto, {})).resolves.toEqual({});
    for (const extra of [
      { status: 'efectuata' },
      { animalId: 3 },
      { creatDeId: 9 },
      { creatDe: 9 },
    ]) {
      await expect(validate(UpdateProgramareDto, extra)).rejects.toThrow(BadRequestException);
    }
    for (const field of ['medicId', 'dataOra', 'durataMin', 'motiv']) {
      await expect(validate(UpdateProgramareDto, { [field]: null })).rejects.toThrow(
        BadRequestException,
      );
    }
  });

  it('validarea produce exact structura comună și primul mesaj pe câmp', async () => {
    try {
      await validate(CreateProgramareDto, { ...validBody, motiv: 'ab' });
      throw new Error('Expected validation failure');
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(BadRequestException);
      if (!(error instanceof BadRequestException)) throw error;
      expect(error.getResponse()).toEqual({
        statusCode: 400,
        message: 'Datele trimise nu sunt valide.',
        error: 'Bad Request',
        errors: { motiv: 'Motivul trebuie să aibă între 3 și 255 de caractere.' },
      });
    }
  });

  it('calendar impune ambele date, fără parametri de paginare/căutare', async () => {
    for (const input of [{}, { de: '2026-11-01' }, { pana: '2026-11-30' }]) {
      await expect(validate(QueryCalendarDto, input, 'query')).rejects.toThrow(BadRequestException);
    }
    const period = { de: '2026-11-01', pana: '2026-11-30' };
    for (const extra of [{ page: '1' }, { search: 'Rex' }, { sort: 'dataOra' }]) {
      await expect(validate(QueryCalendarDto, { ...period, ...extra }, 'query')).rejects.toThrow(
        BadRequestException,
      );
    }
    await expect(validate(QueryCalendarDto, period, 'query')).resolves.toMatchObject(period);
  });

  it('lista permite perioadă absentă sau cu o singură limită și paginarea comună', async () => {
    const result = await validate(QueryListaProgramariDto, {}, 'query');
    expect(result).toMatchObject({ page: 1, pageSize: 20 });
    await expect(
      validate(QueryListaProgramariDto, { de: '2026-11-01' }, 'query'),
    ).resolves.toHaveProperty('de', '2026-11-01');
    await expect(
      validate(QueryListaProgramariDto, { pana: '2026-11-30' }, 'query'),
    ).resolves.toHaveProperty('pana', '2026-11-30');
    await expect(validate(QueryListaProgramariDto, { pageSize: '101' }, 'query')).rejects.toThrow(
      BadRequestException,
    );
  });

  it.each([QueryCalendarDto, QueryListaProgramariDto])(
    '%p: normalizează filtre unice/repetate și refuză status/ID nevalid',
    async (Dto) => {
      const period = { de: '2026-11-01', pana: '2026-11-30' };
      await expect(
        validate(Dto, { ...period, medicId: '2', status: 'programata' }, 'query'),
      ).resolves.toMatchObject({ medicId: [2], status: ['programata'] });
      await expect(
        validate(
          Dto,
          {
            ...period,
            medicId: ['2', '9'],
            status: ['anulata', 'neprezentat'],
          },
          'query',
        ),
      ).resolves.toMatchObject({ medicId: [2, 9], status: ['anulata', 'neprezentat'] });
      for (const extra of [
        { medicId: ['2', '0'] },
        { medicId: '2,9' },
        { medicId: { id: 2 } },
        { status: ['programata', 'nou'] },
        { status: 'programata,anulata' },
        { de: '2026-02-30' },
        { de: '2026-11-01T00:00:00Z' },
      ]) {
        await expect(validate(Dto, { ...period, ...extra }, 'query')).rejects.toThrow(
          BadRequestException,
        );
      }
    },
  );

  it('intervale libere: implicit 30, dată-only strictă, medic obligatoriu', async () => {
    await expect(
      validate(QueryIntervaleLibereDto, { medicId: '2', data: '2026-11-09' }, 'query'),
    ).resolves.toEqual({ medicId: 2, data: '2026-11-09', durataMin: 30 });
    for (const input of [
      { data: '2026-11-09' },
      { medicId: '2' },
      { medicId: '2', data: '2026-02-30' },
      { medicId: '2', data: '2026-11-09T09:00:00Z' },
    ]) {
      await expect(validate(QueryIntervaleLibereDto, input, 'query')).rejects.toThrow(
        BadRequestException,
      );
    }
  });
});

describe('ProgramariController: contractul HTTP și ACL', () => {
  it('publică exact rutele specificate, cu rutele fixe înainte de :id', () => {
    const methods = Object.getOwnPropertyNames(ProgramariController.prototype).filter(
      (key) => key !== 'constructor',
    );
    expect(
      methods.map((key) => {
        const handler = Object.getOwnPropertyDescriptor(ProgramariController.prototype, key)
          ?.value as object;
        return [
          Reflect.getMetadata(METHOD_METADATA, handler),
          Reflect.getMetadata(PATH_METADATA, handler),
        ];
      }),
    ).toEqual([
      [0, '/'],
      [0, 'lista'],
      [0, 'intervale-libere'],
      [0, ':id'],
      [1, '/'],
      [4, ':id'],
      [1, ':id/anuleaza'],
      [1, ':id/neprezentat'],
    ]);
  });

  it('BR-15: acțiunile întorc HTTP 200; medic este read-only', () => {
    expect(Reflect.getMetadata(ROLES_KEY, ProgramariController)).toEqual([
      Rol.ADMIN,
      Rol.RECEPTIE,
      Rol.MEDIC,
    ]);
    const prototype = ProgramariController.prototype;
    for (const handler of [
      prototype.freeSlots,
      prototype.create,
      prototype.update,
      prototype.cancel,
      prototype.noShow,
    ]) {
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual([Rol.ADMIN, Rol.RECEPTIE]);
    }
    expect(Reflect.getMetadata(HTTP_CODE_METADATA, prototype.cancel)).toBe(200);
    expect(Reflect.getMetadata(HTTP_CODE_METADATA, prototype.noShow)).toBe(200);
  });
});
