import { describe, expect, it } from 'vitest';
import { MESAJ_EMAIL, MESAJ_PAROLA } from '@vetcare/shared';
import {
  isOwnAccount,
  validateConfirmation,
  validateEmail,
  validateMedicAccount,
  validateName,
  validatePassword,
} from './validation';

describe('Validări formulare', () => {
  it('folosește mesajul comun pentru email invalid sau prea lung', () => {
    expect(validateEmail('nu-email')).toBe(MESAJ_EMAIL);
    expect(validateEmail('a'.repeat(120) + '@vetcare.ro')).toBe(MESAJ_EMAIL);
    expect(validateEmail(' ANA@vetcare.ro ')).toBeNull();
  });
  it('BR-62: parola are 8–72 caractere, cel puțin o literă și o cifră', () => {
    for (const password of ['', 'scurta1', 'faracifre', '12345678', 'a1' + 'x'.repeat(71)]) {
      expect(validatePassword(password)).toBe(MESAJ_PAROLA);
    }
    expect(validatePassword('Medic123!')).toBeNull();
    expect(validatePassword('a1' + 'x'.repeat(70))).toBeNull();
    expect(validatePassword('a1' + 'ă'.repeat(36))).toBe(MESAJ_PAROLA);
    expect(validatePassword('a1' + 'ă'.repeat(35))).toBeNull();
  });
  it('validează numele complet și confirmarea parolei', () => {
    expect(validateName(' Ab ')).not.toBeNull();
    expect(validateName('Ana Popescu')).toBeNull();
    expect(validateConfirmation('x', 'y')).toBe('Parolele nu coincid.');
    expect(validateConfirmation('x', 'x')).toBeNull();
  });
  it('BR-61: solicită un medic numai pentru conturile de medic', () => {
    expect(validateMedicAccount(null, 'medic')).toBe('Selectați un medic activ fără cont.');
    expect(validateMedicAccount(2, 'medic')).toBeNull();
    expect(validateMedicAccount(null, 'admin')).toBeNull();
    expect(validateMedicAccount(null, 'receptie')).toBeNull();
  });
  it('BR-64: identifică propriul cont pentru blocarea rolului și a dezactivării', () => {
    expect(isOwnAccount(1, 1)).toBe(true);
    expect(isOwnAccount(2, 1)).toBe(false);
    expect(isOwnAccount(1, undefined)).toBe(false);
  });
});
