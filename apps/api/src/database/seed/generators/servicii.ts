import { SERVICES } from '../data/catalogs';
import type { ServiciuSeed } from '../types';

export function generateServices(): ServiciuSeed[] {
  return SERVICES.map(([denumire, categorie, pret, durataMin], index) => ({
    id: index + 1,
    denumire,
    categorie,
    pret,
    durataMin,
    activ: index < 26,
  }));
}
