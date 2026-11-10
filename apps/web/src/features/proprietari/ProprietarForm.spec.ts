import { describe, expect, it } from 'vitest';
import { MESAJ_EMAIL, MESAJ_NUME, MESAJ_TELEFON } from '@vetcare/shared';
import {
  proprietarValidators,
  toProprietarBody,
  type ProprietarFormValues,
} from './ProprietarForm';
import { canManagePatients, ownerName, positiveId } from './common';
import { readProprietariParams } from './api';

const values: ProprietarFormValues = {
  nume: ' Popescu ',
  prenume: ' Ion ',
  telefon: ' +40 722 123 456 ',
  email: ' ION@EXEMPLU.RO ',
  adresa: ' ',
  observatii: '\n',
};
describe('Formular proprietar F4', () => {
  it('validează numele și prenumele la limitele 2–60, după trim', () => {
    for (const validate of [proprietarValidators.nume, proprietarValidators.prenume]) {
      expect(validate(' A ')).toBe(MESAJ_NUME);
      expect(validate(' Ab ')).toBeNull();
      expect(validate('a'.repeat(60))).toBeNull();
      expect(validate('a'.repeat(61))).toBe(MESAJ_NUME);
    }
  });
  it('validează telefonul obligatoriu după eliminarea spațiilor și emailul opțional', () => {
    expect(proprietarValidators.telefon(values.telefon)).toBeNull();
    expect(proprietarValidators.telefon('')).toBe(MESAJ_TELEFON);
    expect(proprietarValidators.telefon('07-12345678')).toBe(MESAJ_TELEFON);
    expect(proprietarValidators.telefon('1'.repeat(16))).toBe(MESAJ_TELEFON);
    expect(proprietarValidators.email('')).toBeNull();
    expect(proprietarValidators.email('invalid')).toBe(MESAJ_EMAIL);
    expect(proprietarValidators.email('a'.repeat(121))).toBe(MESAJ_EMAIL);
  });
  it('normalizează telefonul/emailul și trimite null pentru opționalele goale', () => {
    expect(toProprietarBody(values)).toEqual({
      nume: 'Popescu',
      prenume: 'Ion',
      telefon: '+40722123456',
      email: 'ion@exemplu.ro',
      adresa: null,
      observatii: null,
    });
    expect(toProprietarBody({ ...values, email: ' ' }).email).toBeNull();
    expect(proprietarValidators.adresa('a'.repeat(256))).toBeTruthy();
    expect(proprietarValidators.observatii('a'.repeat(2001))).toBeTruthy();
  });
  it('respectă rolurile A/R la scriere și M doar citire; numele rămâne Nume Prenume', () => {
    expect(canManagePatients('admin')).toBe(true);
    expect(canManagePatients('receptie')).toBe(true);
    expect(canManagePatients('medic')).toBe(false);
    expect(canManagePatients(undefined)).toBe(false);
    expect(ownerName({ nume: 'Popescu', prenume: 'Ion' })).toBe('Popescu Ion');
  });
  it('BR-06: lista implicită este activă, iar filtrele, sortarea și paginarea vin din URL', () => {
    expect(readProprietariParams(new URLSearchParams())).toEqual({
      activ: 'true',
      search: '',
      page: 1,
      pageSize: 20,
      sort: 'nume',
      order: 'asc',
    });
    expect(
      readProprietariParams(
        new URLSearchParams('activ=toate&search=0722&sort=nrAnimale&order=desc&page=3&pageSize=50'),
      ),
    ).toEqual({
      activ: 'toate',
      search: '0722',
      sort: 'nrAnimale',
      order: 'desc',
      page: 3,
      pageSize: 50,
    });
    expect(
      readProprietariParams(new URLSearchParams('sort=telefon&page=-1&pageSize=3&activ=no')).sort,
    ).toBe('nume');
    expect(positiveId('1x')).toBeNull();
    expect(positiveId('0')).toBeNull();
    expect(positiveId('9007199254740992')).toBeNull();
    expect(positiveId('12')).toBe(12);
  });
});
