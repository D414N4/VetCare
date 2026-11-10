import { describe, expect, it } from 'vitest';
import { MESAJ_EMAIL, MESAJ_NUME, MESAJ_PRET, MESAJ_TELEFON } from '@vetcare/shared';
import {
  catalogPermissions,
  MAX_DECIMAL,
  readCatalogParams,
  toDecimal,
  validDecimal,
} from './catalog';
import { medicValidators, toMedicBody } from './MedicForm';
import { medicActivationMessage } from './MediciPage';

describe('Formular medic și conversii nomenclatoare', () => {
  it('validează numele, telefonul normalizat și emailul opțional cu mesajele comune', () => {
    expect(medicValidators.nume(' A ')).toBe(MESAJ_NUME);
    expect(medicValidators.prenume('x'.repeat(61))).toBe(MESAJ_NUME);
    expect(medicValidators.telefon('+40 712 345 678')).toBeNull();
    expect(medicValidators.telefon('123')).toBe(MESAJ_TELEFON);
    expect(medicValidators.email('')).toBeNull();
    expect(medicValidators.email('invalid')).toBe(MESAJ_EMAIL);
    expect(medicValidators.specializare('x'.repeat(101))).not.toBeNull();
  });
  it('normalizează numele, emailul, telefonul și câmpurile opționale', () => {
    expect(
      toMedicBody({
        nume: ' Pop ',
        prenume: ' Ana ',
        specializare: ' ',
        telefon: '+40 712 345 678',
        email: ' ANA@CLINICA.RO ',
      }),
    ).toEqual({
      nume: 'Pop',
      prenume: 'Ana',
      specializare: null,
      telefon: '+40712345678',
      email: 'ana@clinica.ro',
    });
  });
  it('BR-05: confirmă explicit dezactivarea contului asociat medicului', () => {
    const medic = {
      id: 1,
      nume: 'Pop',
      prenume: 'Ana',
      specializare: null,
      telefon: null,
      email: null,
      activ: true,
      areCont: true,
    };
    expect(medicActivationMessage(medic)).toContain(
      'Contul de utilizator asociat va fi dezactivat și el.',
    );
    expect(medicActivationMessage({ ...medic, areCont: false })).not.toContain(
      'Contul de utilizator',
    );
    expect(medicActivationMessage({ ...medic, activ: false })).toContain(
      'nu va fi reactivat automat',
    );
  });
  it('convertește zecimalele RO fără a transforma câmpurile goale în zero', () => {
    expect(toDecimal('12,50')).toBe(12.5);
    expect(toDecimal('12.50')).toBe(12.5);
    expect(toDecimal('')).toBeNaN();
    expect(toDecimal('12abc')).toBeNaN();
    expect(validDecimal(MAX_DECIMAL)).toBe(true);
    expect(validDecimal('99999999,99')).toBe(true);
    for (const value of [-1, 100_000_000, '0,001', 0.00000000001, '', Infinity, NaN])
      expect(validDecimal(value)).toBe(false);
    expect(MESAJ_PRET).toBe('Prețul trebuie să fie un număr pozitiv, cu cel mult două zecimale.');
  });
});
describe('BR-06: starea listelor de nomenclatoare în URL', () => {
  it('implicit afișează numai activele și respinge sortări și paginări nepermise', () => {
    expect(
      readCatalogParams(new URLSearchParams('page=-2&pageSize=500&sort=email&activ=invalid'), [
        'nume',
        'specializare',
      ]),
    ).toEqual({
      page: 1,
      pageSize: 20,
      sort: 'nume',
      order: 'asc',
      search: '',
      activ: 'true',
    });
  });
  it('restabilește căutarea, sortarea și filtrele cu back/forward', () => {
    expect(
      readCatalogParams(
        new URLSearchParams(
          'page=3&pageSize=50&sort=specializare&activ=toate&order=desc&search=Ana',
        ),
        ['nume', 'specializare'],
      ),
    ).toEqual({
      page: 3,
      pageSize: 50,
      sort: 'specializare',
      order: 'desc',
      search: 'Ana',
      activ: 'toate',
    });
  });
});
describe('Permisiuni catalog și operații stoc', () => {
  it.each([
    ['admin', true, true, true],
    ['receptie', false, true, false],
    ['medic', false, false, false],
    [undefined, false, false, false],
  ] as const)('aplică rolul %s', (role, manage, stockEntry, stockAdjustment) => {
    expect(catalogPermissions(role)).toEqual({ manage, stockEntry, stockAdjustment });
  });
});
