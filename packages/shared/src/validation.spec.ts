import { describe, expect, it } from 'vitest';
import { REGEX_MICROCIP, REGEX_PAROLA, REGEX_TELEFON } from './validation';

describe('Validări comune', () => {
  it('validează telefonul și microcipul fără spații', () => {
    expect(REGEX_TELEFON.test('+40722123456')).toBe(true);
    expect(REGEX_TELEFON.test('123')).toBe(false);
    expect(REGEX_MICROCIP.test('642093100000777')).toBe(true);
    expect(REGEX_MICROCIP.test('64209310000077a')).toBe(false);
  });
  it('validează parola la limitele bcrypt', () => {
    expect(REGEX_PAROLA.test('Admin123!')).toBe(true);
    expect(REGEX_PAROLA.test('fara-cifre')).toBe(false);
    expect(REGEX_PAROLA.test('a1'.repeat(37))).toBe(false);
  });
});
