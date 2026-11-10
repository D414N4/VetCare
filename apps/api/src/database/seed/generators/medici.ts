import { ascii, clinicTime, type SeedContext } from '../context';
import { DOCTORS } from '../data/catalogs';
import type { MedicSeed } from '../types';

export function generateDoctors(context: SeedContext): MedicSeed[] {
  return DOCTORS.map((doctor, index) => ({
    ...doctor,
    id: index + 1,
    telefon: `07${context.rng.string.numeric(8)}`,
    email: `${ascii(doctor.prenume)}.${ascii(doctor.nume)}@vetcare.ro`,
    creatLa: clinicTime(context.startDay, 0),
  }));
}
