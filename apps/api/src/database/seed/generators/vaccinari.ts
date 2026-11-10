import {
  chance,
  clinicDay,
  pick,
  randomDay,
  shiftDay,
  shiftMonth,
  shiftYear,
  type SeedContext,
} from '../context';
import { MEDICINES } from '../data/catalogs';
import { EXTERNAL_CLINICS } from '../data/names';
import type {
  AnimalSeed,
  ConsultationPlan,
  ConsultatieSeed,
  MedicamentSeed,
  VaccinareSeed,
} from '../types';

export function compatibleVaccines(
  specieId: number,
  medicines: MedicamentSeed[],
): MedicamentSeed[] {
  return medicines.filter(
    (medicine) =>
      medicine.esteVaccin &&
      (MEDICINES[medicine.id - 1][6] as readonly number[]).includes(specieId),
  );
}

export function generateVaccinations(
  context: SeedContext,
  consultations: ConsultatieSeed[],
  plans: Map<number, ConsultationPlan>,
  animals: AnimalSeed[],
  medicines: MedicamentSeed[],
): VaccinareSeed[] {
  const rows: VaccinareSeed[] = [];
  const animalById = new Map(animals.map((animal) => [animal.id, animal]));
  const internalPairs = new Set<string>();
  const oldExternalPairs = new Set<string>();
  const add = (
    animal: AnimalSeed,
    medicine: MedicamentSeed,
    day: string,
    consultatieId: number | null,
    observatii: string | null,
  ): void => {
    rows.push({
      id: rows.length + 1,
      animalId: animal.id,
      medicamentId: medicine.id,
      consultatieId,
      dataAdministrarii: day,
      dataRapel: animal.dataNasterii > shiftMonth(day, -4) ? shiftDay(day, 21) : shiftYear(day, 1),
      serieLot: `A${context.rng.string.numeric(6)}`,
      observatii,
    });
  };
  for (const consultation of consultations) {
    if (plans.get(consultation.id)!.reason !== 'Vaccinare') {
      continue;
    }
    const animal = animalById.get(consultation.animalId)!;
    const vaccines = context.rng.helpers.shuffle(compatibleVaccines(animal.specieId, medicines));
    const chosen = vaccines.slice(0, chance(context, 0.3) ? 2 : 1);
    for (const vaccine of chosen) {
      add(animal, vaccine, clinicDay(consultation.dataOra), consultation.id, null);
      internalPairs.add(`${animal.id}:${vaccine.id}`);
    }
  }
  const domesticAnimals = animals.filter((animal) => animal.specieId <= 2);
  const oldCandidates = context.rng.helpers.shuffle(
    domesticAnimals.filter((animal) => animal.dataNasterii <= shiftDay(context.today, -380)),
  );
  const externalCount = Math.round(domesticAnimals.length * 0.35);
  for (const animal of oldCandidates.slice(0, externalCount)) {
    const compatible = compatibleVaccines(animal.specieId, medicines);
    const unused = compatible.filter((vaccine) => !internalPairs.has(`${animal.id}:${vaccine.id}`));
    const vaccine = pick(context, unused.length > 0 ? unused : compatible);
    const day = randomDay(context, shiftDay(context.today, -380), shiftDay(context.today, -330));
    add(animal, vaccine, day, null, `Administrat la Clinica ${pick(context, EXTERNAL_CLINICS)}`);
    oldExternalPairs.add(`${animal.id}:${vaccine.id}`);
  }
  const recentCandidates = animals
    .filter((animal) => animal.activ && animal.specieId <= 3)
    .sort((a, b) => b.creatLa.getTime() - a.creatLa.getTime() || a.id - b.id)
    .slice(0, 40);
  for (const animal of context.rng.helpers.shuffle(recentCandidates).slice(0, 20)) {
    const compatible = compatibleVaccines(animal.specieId, medicines).filter(
      (vaccine) => !oldExternalPairs.has(`${animal.id}:${vaccine.id}`),
    );
    const vaccine = pick(context, compatible);
    const earliest = [context.startDay, animal.dataNasterii].sort().at(-1)!;
    const day = randomDay(context, earliest, context.today);
    add(animal, vaccine, day, null, `Administrat la Clinica ${pick(context, EXTERNAL_CLINICS)}`);
  }
  return rows;
}
