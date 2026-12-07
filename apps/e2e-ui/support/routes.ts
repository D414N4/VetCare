import type { Rol } from './accounts';

export interface RouteCase {
  path: string;
  name: string;
  roles: Rol[];
}

const all: Rol[] = ['admin', 'receptie', 'medic'];

/** Rutele din docs/UI.md §3.6 (fără /login), cu rolurile care au acces. */
export const ROUTES: RouteCase[] = [
  { path: '/', name: 'Tablou de bord', roles: all },
  { path: '/programari', name: 'M6 Calendar', roles: all },
  { path: '/consultatii', name: 'M7 Lista consultațiilor', roles: all },
  { path: '/consultatii/:consultatie', name: 'M7 Consultație', roles: all },
  { path: '/proprietari', name: 'M1 Lista', roles: all },
  { path: '/proprietari/:proprietar', name: 'M1 Detaliu', roles: all },
  { path: '/animale', name: 'M2 Lista', roles: all },
  { path: '/animale/:animal', name: 'R1 Fișa pacientului', roles: all },
  { path: '/vaccinari', name: 'M8 Registrul de vaccinări', roles: all },
  { path: '/facturi', name: 'M9 Lista', roles: all },
  { path: '/facturi/:factura', name: 'M9 Detaliu', roles: all },
  { path: '/medici', name: 'M3 Medici', roles: all },
  { path: '/servicii', name: 'M4 Servicii', roles: all },
  { path: '/medicamente', name: 'M5 Medicamente', roles: all },
  { path: '/rapoarte/rapeluri', name: 'R2 Rapeluri', roles: all },
  { path: '/rapoarte/incasari', name: 'R3 Încasări', roles: ['admin'] },
  { path: '/rapoarte/ocupare', name: 'R4 Ocupare', roles: ['admin'] },
  { path: '/rapoarte/stoc', name: 'R5 Stoc', roles: all },
  { path: '/rapoarte/specii', name: 'R6 Specii', roles: ['admin', 'medic'] },
  { path: '/administrare/utilizatori', name: 'M10 Utilizatori', roles: ['admin'] },
  { path: '/administrare/specii', name: 'M10 Specii', roles: ['admin'] },
  { path: '/profil', name: 'Profil', roles: all },
];

export interface RouteIds {
  consultatie: number;
  proprietar: number;
  animal: number;
  factura: number;
}

export function resolvePath(path: string, ids: RouteIds): string {
  return path.replace(/:(consultatie|proprietar|animal|factura)/, (_, key: keyof RouteIds) =>
    String(ids[key]),
  );
}
