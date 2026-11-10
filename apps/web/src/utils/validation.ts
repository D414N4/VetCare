import { MESAJ_EMAIL, MESAJ_PAROLA, REGEX_PAROLA, type Rol } from '@vetcare/shared';

export const validateEmail = (value: string) =>
  value.trim().length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
    ? null
    : MESAJ_EMAIL;
export const validatePassword = (value: string) =>
  REGEX_PAROLA.test(value) && new TextEncoder().encode(value).length <= 72 ? null : MESAJ_PAROLA;
export const validateName = (value: string) =>
  value.trim().length >= 3 && value.trim().length <= 120
    ? null
    : 'Numele complet trebuie să aibă între 3 și 120 de caractere.';
export const validateConfirmation = (value: string, password: string) =>
  value === password ? null : 'Parolele nu coincid.';
export const validateMedicAccount = (medicId: number | null, role: Rol) =>
  role === 'medic' && medicId === null ? 'Selectați un medic activ fără cont.' : null;
export const isOwnAccount = (userId: number, currentUserId: number | undefined) =>
  userId === currentUserId;
