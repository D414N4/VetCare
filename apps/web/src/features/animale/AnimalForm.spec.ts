import { afterEach, describe, expect, it, vi } from 'vitest';
import { MESAJ_MICROCIP } from '@vetcare/shared';
import {
  animalValidators,
  toAnimalBody,
  toAnimalUpdateBody,
  validateBirthDate,
  type AnimalFormValues,
} from './AnimalForm';
import { readAnimaleParams } from './api';

const values: AnimalFormValues = {
  proprietarId: 7,
  specieId: 2,
  nume: ' Rex ',
  rasa: ' ',
  sex: 'M',
  dataNasterii: '2020-03-29',
  culoare: '',
  microcip: ' ',
  sterilizat: false,
  observatii: '\n',
};
afterEach(() => vi.useRealTimers());
describe('Formular animal F4', () => {
  it('BR-01: cere un proprietar și o specie și acceptă nume 1–60', () => {
    expect(animalValidators.proprietarId(null)).toBeTruthy();
    expect(animalValidators.specieId(null)).toBeTruthy();
    expect(animalValidators.nume(' R ')).toBeNull();
    expect(animalValidators.nume(' ')).toBeTruthy();
    expect(animalValidators.nume('a'.repeat(60))).toBeNull();
    expect(animalValidators.nume('a'.repeat(61))).toBeTruthy();
    expect(() => toAnimalBody({ ...values, proprietarId: null })).toThrow();
    expect(() => toAnimalBody({ ...values, specieId: null })).toThrow();
  });
  it('BR-02: microcipul opțional are exact 15 cifre; unicitatea este verificată de API', () => {
    expect(animalValidators.microcip('')).toBeNull();
    expect(animalValidators.microcip(' ')).toBeNull();
    expect(animalValidators.microcip('123456789012345')).toBeNull();
    for (const value of ['12345678901234', '1234567890123456', '12345678901234x']) {
      expect(animalValidators.microcip(value)).toBe(MESAJ_MICROCIP);
    }
  });
  it('BR-03: refuză viitorul și datele inexistente, acceptă azi în Europe/Bucharest', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-28T22:30:00Z'));
    expect(validateBirthDate('2026-03-29')).toBeNull();
    expect(validateBirthDate('2026-03-30')).toBe('Data nașterii nu poate fi în viitor.');
    expect(validateBirthDate('2026-02-29')).toBe('Data nașterii nu este validă.');
    expect(validateBirthDate('2024-02-29')).toBeNull();
    expect(validateBirthDate('29.03.2026')).toBe('Data nașterii nu este validă.');
    expect(validateBirthDate(null)).toBeNull();
  });
  it('trimite date-only neschimbat, sex, sterilizare și null-uri opționale', () => {
    expect(toAnimalBody(values)).toEqual({
      proprietarId: 7,
      specieId: 2,
      nume: 'Rex',
      rasa: null,
      sex: 'M',
      dataNasterii: '2020-03-29',
      culoare: null,
      microcip: null,
      sterilizat: false,
      observatii: null,
    });
    expect(
      toAnimalBody({ ...values, dataNasterii: null, sex: 'F', sterilizat: true }),
    ).toMatchObject({
      dataNasterii: null,
      sex: 'F',
      sterilizat: true,
    });
    expect(animalValidators.sex('F')).toBeNull();
    expect(animalValidators.sex('X')).toBeTruthy();
    expect(animalValidators.rasa('x'.repeat(81))).toBeTruthy();
    expect(animalValidators.culoare('x'.repeat(61))).toBeTruthy();
    expect(animalValidators.observatii('x'.repeat(2001))).toBeTruthy();
  });
  it('BR-06: păstrează referința istorică fără a retrimite proprietarul nemodificat', () => {
    const animal = { proprietarId: 7 };
    expect(toAnimalUpdateBody(values, animal)).not.toHaveProperty('proprietarId');
    expect(toAnimalUpdateBody({ ...values, proprietarId: 8 }, animal).proprietarId).toBe(8);
  });
  it('BR-06: filtrele active/specie/proprietar sunt în URL și valorile invalide sunt ignorate', () => {
    expect(readAnimaleParams(new URLSearchParams())).toMatchObject({ activ: 'true', sort: 'nume' });
    expect(
      readAnimaleParams(
        new URLSearchParams(
          'specieId=2&proprietarId=7&activ=false&sort=proprietar&search=Rex&page=2',
        ),
      ),
    ).toMatchObject({
      specieId: 2,
      proprietarId: 7,
      activ: 'false',
      sort: 'proprietar',
      search: 'Rex',
      page: 2,
    });
    const invalid = readAnimaleParams(new URLSearchParams('specieId=-1&proprietarId=1x'));
    expect(invalid).not.toHaveProperty('specieId');
    expect(invalid).not.toHaveProperty('proprietarId');
  });
});
