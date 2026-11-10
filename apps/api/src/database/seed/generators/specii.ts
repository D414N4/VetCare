import { SPECIES } from '../data/catalogs';
import type { SpecieSeed } from '../types';

export function generateSpecies(): SpecieSeed[] {
  return SPECIES.map((specie, index) => ({ id: index + 1, denumire: specie.denumire }));
}
