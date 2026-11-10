import { chance, type SeedContext } from '../context';
import { MEDICINES } from '../data/catalogs';
import { PRESCRIPTION_PROBABILITY } from '../data/reasons';
import type {
  AnimalSeed,
  ConsultationPlan,
  ConsultatieSeed,
  MedicamentSeed,
  PrescriptieSeed,
} from '../types';

function isCompatible(medicineId: number, speciesId: number): boolean {
  return (MEDICINES[medicineId - 1][6] as readonly number[]).includes(speciesId);
}

export function generatePrescriptions(
  context: SeedContext,
  consultations: ConsultatieSeed[],
  plans: Map<number, ConsultationPlan>,
  animals: AnimalSeed[],
  medicines: MedicamentSeed[],
): PrescriptieSeed[] {
  const rows: PrescriptieSeed[] = [];
  const animalById = new Map(animals.map((animal) => [animal.id, animal]));
  const medicineById = new Map(medicines.map((medicine) => [medicine.id, medicine]));
  for (const consultation of consultations) {
    const reason = plans.get(consultation.id)!.reason;
    if (!chance(context, PRESCRIPTION_PROBABILITY[reason] ?? 0)) {
      continue;
    }
    const animal = animalById.get(consultation.animalId)!;
    const count = context.rng.number.int({ min: 1, max: 2 });
    let candidates: number[];
    if (reason === 'Deparazitare') {
      candidates = animal.specieId === 1 ? [17, 19, 20] : [18, 20];
    } else if (reason === 'Intervenție chirurgicală' || reason === 'Detartraj') {
      candidates = [
        context.rng.helpers.arrayElement([9, 23]),
        context.rng.helpers.arrayElement([12, 16]),
      ];
    } else if (reason === 'Problemă dermatologică') {
      candidates = [9, 13, 20, 21];
    } else {
      candidates = [9, 10, 11, 12, 13, 14, 15, 16, 21, 22, 23];
    }
    candidates = candidates.filter(
      (id) =>
        isCompatible(id, animal.specieId) &&
        !(animal.observatii === 'Alergic la penicilină.' && [9, 23].includes(id)),
    );
    if (candidates.length === 0) {
      candidates = [11];
    }
    const chosen = context.rng.helpers.shuffle(candidates).slice(0, count);
    for (const id of chosen) {
      const medicine = medicineById.get(id)!;
      const singleDose = [17, 18, 19, 20, 22].includes(id);
      const cantitate =
        id === 19 || ['pipetă', 'flacon'].includes(medicine.unitateMasura)
          ? 1
          : context.rng.number.int({ min: 5, max: 20 });
      let doza: string;
      if (medicine.unitateMasura === 'ml') {
        doza = '0,1 ml/kg pe zi';
      } else if (medicine.unitateMasura === 'pipetă') {
        doza = '1 pipetă';
      } else if (id === 21) {
        doza = '3 picături în fiecare ureche de 2 ori pe zi';
      } else if (medicine.unitateMasura === 'flacon') {
        doza = 'Administrare în clinică, conform greutății';
      } else {
        doza = context.rng.helpers.arrayElement(['1 cp la 12 ore', '1 cp pe zi']);
      }
      rows.push({
        id: rows.length + 1,
        consultatieId: consultation.id,
        medicamentId: id,
        cantitate,
        doza,
        durataZile: singleDose ? null : context.rng.number.int({ min: 3, max: 14 }),
        instructiuni: singleDose
          ? 'Doză unică, conform recomandării medicului.'
          : 'Respectați schema de tratament prescrisă.',
        eliberat: chance(context, 0.8),
        pretAplicat: medicine.pretUnitar,
      });
    }
  }
  return rows;
}
