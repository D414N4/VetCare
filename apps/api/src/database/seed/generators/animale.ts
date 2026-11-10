import {
  chance,
  clinicDay,
  clinicTime,
  nextMicrochip,
  pick,
  randomDay,
  shiftMonth,
  shiftYear,
  shuffledFlags,
  type SeedContext,
} from '../context';
import { SPECIES } from '../data/catalogs';
import { ANIMAL_NOTES, COLORS, PET_NAMES } from '../data/names';
import type { AnimalSeed, ProprietarSeed } from '../types';

export function speciesPopulation(context: SeedContext, total: number): number[] {
  const quotas = SPECIES.map((species, index) => ({
    id: index + 1,
    count: Math.floor((total * species.weight) / 100),
    remainder: ((total * species.weight) % 100) / 100,
  }));
  let remaining = total - quotas.reduce((sum, quota) => sum + quota.count, 0);
  for (const quota of [...quotas].sort((a, b) => b.remainder - a.remainder)) {
    if (remaining-- > 0) {
      quota.count++;
    }
  }
  return context.rng.helpers.shuffle(
    quotas.flatMap(({ id, count }) => Array<number>(count).fill(id)),
  );
}

export function animalWeight(context: SeedContext, animal: AnimalSeed): number {
  let [min, max]: [number, number] = [...SPECIES[animal.specieId - 1].kg];
  if (animal.specieId === 1) {
    if (['Bichon Maltez', 'Yorkshire Terrier', 'Shih Tzu'].includes(animal.rasa)) {
      [min, max] = [3, 10];
    } else if (
      [
        'Labrador Retriever',
        'Ciobănesc German',
        'Golden Retriever',
        'Husky Siberian',
        'Ciobănesc Mioritic',
      ].includes(animal.rasa)
    ) {
      [min, max] = [22, 45];
    } else {
      [min, max] = [8, 24];
    }
  }
  return context.rng.number.float({ min, max, fractionDigits: 2 });
}

export function generateAnimals(
  context: SeedContext,
  owners: ProprietarSeed[],
): { rows: AnimalSeed[]; weights: Map<number, number> } {
  const counts = [
    ...context.rng.helpers.shuffle([
      ...Array<number>(187).fill(1),
      ...Array<number>(75).fill(2),
      ...Array<number>(30).fill(3),
    ]),
    ...Array<number>(8).fill(1),
  ];
  const species = speciesPopulation(context, 435);
  const notes = shuffledFlags(context, 435, Math.round(435 * 0.06));
  const rows: AnimalSeed[] = [];
  const weights = new Map<number, number>();
  for (const owner of owners) {
    for (let count = 0; count < counts[owner.id - 1]; count++) {
      const id = rows.length + 1;
      const specieId = species[id - 1];
      const speciesDefinition = SPECIES[specieId - 1];
      const domestic = specieId <= 2;
      const dataNasterii = randomDay(
        context,
        shiftYear(context.today, domestic ? -16 : -6),
        shiftMonth(context.today, -3),
      );
      const registrationDay = [clinicDay(owner.creatLa), dataNasterii].sort().at(-1)!;
      const animal: AnimalSeed = {
        id,
        proprietarId: owner.id,
        specieId,
        nume: pick(context, PET_NAMES),
        rasa: pick(context, speciesDefinition.breeds),
        sex: chance(context, 0.5) ? 'M' : 'F',
        dataNasterii,
        culoare: pick(context, COLORS),
        microcip: domestic && chance(context, 0.7) ? nextMicrochip(context) : null,
        sterilizat:
          domestic && dataNasterii < shiftYear(context.today, -1) && chance(context, 0.45),
        activ: owner.activ && id > 4,
        observatii: notes[id - 1] ? pick(context, ANIMAL_NOTES) : null,
        creatLa: clinicTime(registrationDay, 0),
      };
      rows.push(animal);
      weights.set(id, animalWeight(context, animal));
    }
  }
  return { rows, weights };
}
