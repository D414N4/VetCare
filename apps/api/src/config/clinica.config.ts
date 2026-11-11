import { registerAs } from '@nestjs/config';

export interface ClinicaConfig {
  nume: string;
  adresa: string;
  telefon: string;
  email: string;
}

export const clinicaConfig = registerAs('clinica', (): ClinicaConfig => ({
  nume: process.env.CLINICA_NUME || 'Clinica Veterinară VetCare',
  adresa: process.env.CLINICA_ADRESA || 'Str. Exemplu nr. 10, Sector 3, București',
  telefon: process.env.CLINICA_TELEFON || '021 000 0000',
  email: process.env.CLINICA_EMAIL || 'contact@vetcare.ro',
}));
