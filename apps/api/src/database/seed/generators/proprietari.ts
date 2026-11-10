import {
  ascii,
  clinicTime,
  pick,
  randomDay,
  shiftDay,
  shuffledFlags,
  type SeedContext,
} from '../context';
import { FEMALE_NAMES, LAST_NAMES, MALE_NAMES, OWNER_NOTES } from '../data/names';
import type { ProprietarSeed } from '../types';

export function generateOwners(context: SeedContext): ProprietarSeed[] {
  const emails = shuffledFlags(context, 300, 180);
  const addresses = shuffledFlags(context, 300, 240);
  const notes = shuffledFlags(context, 300, 15);
  const older = shuffledFlags(context, 300, 120);
  const ilfov = context.rng.helpers.shuffle([
    ...Array.from({ length: 24 }, () => true),
    ...Array.from({ length: 216 }, () => false),
  ]);
  const phones = new Set<string>();
  let addressIndex = 0;
  return Array.from({ length: 300 }, (_, index) => {
    const id = index + 1;
    const nume = pick(context, LAST_NAMES);
    const prenume = pick(context, index % 2 === 0 ? FEMALE_NAMES : MALE_NAMES);
    let telefon: string;
    do {
      telefon = `07${context.rng.string.numeric(8)}`;
    } while (phones.has(telefon));
    phones.add(telefon);
    let adresa: string | null = null;
    if (addresses[index]) {
      const location = ilfov[addressIndex++]
        ? `${pick(context, ['Voluntari', 'Otopeni', 'Chiajna', 'Pantelimon', 'Bragadiru'])}, Ilfov`
        : `Sector ${context.rng.number.int({ min: 1, max: 6 })}, București`;
      adresa = `${context.rng.location.street()} nr. ${context.rng.number.int({ min: 1, max: 120 })}, ${location}`;
    }
    const activ = id <= 292;
    const lastRegistration = activ ? context.today : shiftDay(context.inactivePatientFrom, -1);
    const createdDay = older[index]
      ? context.startDay
      : randomDay(context, context.startDay, lastRegistration);
    return {
      id,
      nume,
      prenume,
      telefon,
      email: emails[index] ? `${ascii(prenume)}.${ascii(nume)}${id}@exemplu.ro` : null,
      adresa,
      observatii: notes[index] ? pick(context, OWNER_NOTES) : null,
      activ,
      creatLa: clinicTime(createdDay, 0),
    };
  });
}
