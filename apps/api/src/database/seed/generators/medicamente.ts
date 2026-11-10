import { type SeedContext } from '../context';
import { MEDICINES } from '../data/catalogs';
import type { MedicamentSeed } from '../types';

export function generateMedicines(): MedicamentSeed[] {
  return MEDICINES.map(
    ([denumire, esteVaccin, forma, unitateMasura, pretUnitar, stocMinim], index) => ({
      id: index + 1,
      denumire,
      esteVaccin,
      forma,
      unitateMasura,
      pretUnitar,
      stocMinim,
      stocCurent: 0,
      activ: true,
    }),
  );
}

export function finalizeStock(context: SeedContext, medicines: MedicamentSeed[]): void {
  const fixedStock: Readonly<Record<string, number>> = {
    'Nobivac L4': 3,
    'Cerenia 16 mg': 4,
    'Otomax picături auriculare': 1,
    'Purevax Rabies': 7,
    'Gabapentin 100 mg': 24,
    'Ser fiziologic 500 ml': 12,
    'Purevax RCPCh': 24,
    'Meloxicam 1,5 mg/ml': 350,
  };
  for (const medicine of medicines) {
    const factor = context.rng.number.float({ min: 1.8, max: 4 });
    const multiple = ['buc', 'ml'].includes(medicine.unitateMasura) ? 10 : 1;
    medicine.stocCurent =
      fixedStock[medicine.denumire] ??
      Math.round((medicine.stocMinim * factor) / multiple) * multiple;
  }
}
