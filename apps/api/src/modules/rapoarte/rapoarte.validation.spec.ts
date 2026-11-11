import { BadRequestException, type Type } from '@nestjs/common';
import { Rol } from '@vetcare/shared';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { createValidationPipe } from '../../common/validation';
import {
  QueryOcupareDto,
  QueryPerioadaRaportDto,
  QueryRapeluriDto,
  QueryStocRaportDto,
} from './dto/query-rapoarte.dto';
import { RapoarteController } from './rapoarte.controller';

function validate(metatype: Type<object>, input: Record<string, unknown>) {
  return createValidationPipe().transform(input, { metatype, type: 'query' }) as Promise<object>;
}

async function errorsOf(metatype: Type<object>, input: Record<string, unknown>) {
  try {
    await validate(metatype, input);
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    const response = (error as BadRequestException).getResponse() as {
      message: string;
      errors: Record<string, string>;
    };
    expect(response.message).toBe('Datele trimise nu sunt valide.');
    return response.errors;
  }
  throw new Error('Parametrii trebuiau refuzați.');
}

describe('Rapoarte: parametrii de interogare', () => {
  it('R2: orizontul implicit este 30 de zile, cu restanțe', async () => {
    expect(await validate(QueryRapeluriDto, {})).toEqual(
      expect.objectContaining({ zile: 30, includeRestante: 'true' }),
    );
    expect(
      await validate(QueryRapeluriDto, {
        zile: '365',
        includeRestante: 'false',
        specieId: '2',
        medicamentId: '4',
      }),
    ).toEqual(
      expect.objectContaining({
        zile: 365,
        includeRestante: 'false',
        specieId: 2,
        medicamentId: 4,
      }),
    );
  });

  it.each(['0', '366', 'abc', '1.5'])('R2: refuză orizontul %s', async (zile) => {
    expect(await errorsOf(QueryRapeluriDto, { zile })).toEqual({
      zile: 'Orizontul trebuie să fie între 1 și 365 de zile.',
    });
  });

  it('R2: refuză filtrele invalide', async () => {
    expect(
      await errorsOf(QueryRapeluriDto, {
        includeRestante: 'da',
        specieId: 'x',
        medicamentId: '0',
      }),
    ).toEqual({
      includeRestante: 'Filtrul pentru restanțe nu este valid.',
      specieId: 'Specia trebuie să fie un identificator valid.',
      medicamentId: 'Vaccinul trebuie să fie un identificator valid.',
    });
  });

  it('perioada trebuie să aibă formatul YYYY-MM-DD și o dată reală', async () => {
    expect(await validate(QueryPerioadaRaportDto, { de: '2026-11-01' })).toEqual(
      expect.objectContaining({ de: '2026-11-01' }),
    );
    expect(
      await errorsOf(QueryPerioadaRaportDto, { de: '2026-13-01', pana: '01.11.2026' }),
    ).toEqual({
      de: 'Data de început nu este validă.',
      pana: 'Data de sfârșit nu este validă.',
    });
  });

  it('R4: medicId este repetabil și se convertește în listă de numere', async () => {
    expect(await validate(QueryOcupareDto, { medicId: '2' })).toEqual(
      expect.objectContaining({ medicId: [2] }),
    );
    expect(await validate(QueryOcupareDto, { medicId: ['1', '3'] })).toEqual(
      expect.objectContaining({ medicId: [1, 3] }),
    );
    expect(await errorsOf(QueryOcupareDto, { medicId: ['1', 'a'] })).toEqual({
      medicId: 'Medicul trebuie să fie un identificator valid.',
    });
    expect(await errorsOf(QueryOcupareDto, { medicId: '0' })).toEqual({
      medicId: 'Medicul trebuie să fie un identificator valid.',
    });
  });

  it('R5: starea stocului și tipul acceptă doar valorile cunoscute', async () => {
    expect(await validate(QueryStocRaportDto, { stareStoc: 'critic', esteVaccin: 'true' })).toEqual(
      expect.objectContaining({ stareStoc: 'critic', esteVaccin: 'true' }),
    );
    expect(await errorsOf(QueryStocRaportDto, { stareStoc: 'rau', esteVaccin: '1' })).toEqual({
      stareStoc: 'Starea stocului nu este validă.',
      esteVaccin: 'Filtrul pentru vaccin nu este valid.',
    });
  });
});

describe('Rapoarte: rolurile pe rute (docs/API.md §15)', () => {
  const prototype = RapoarteController.prototype;

  it('implicit A R M: fișa pacientului, PDF-ul, rapelurile, stocul și tabloul de bord', () => {
    expect(Reflect.getMetadata(ROLES_KEY, RapoarteController)).toEqual([
      Rol.ADMIN,
      Rol.RECEPTIE,
      Rol.MEDIC,
    ]);
    for (const handler of [
      prototype.fisa,
      prototype.fisaPdf,
      prototype.rapeluri,
      prototype.stoc,
      prototype.tabloDeBord,
    ])
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toBeUndefined();
  });

  it('încasările și ocuparea sunt doar pentru admin; speciile pentru admin și medic', () => {
    expect(Reflect.getMetadata(ROLES_KEY, prototype.incasari)).toEqual([Rol.ADMIN]);
    expect(Reflect.getMetadata(ROLES_KEY, prototype.ocupare)).toEqual([Rol.ADMIN]);
    expect(Reflect.getMetadata(ROLES_KEY, prototype.specii)).toEqual([Rol.ADMIN, Rol.MEDIC]);
  });
});
