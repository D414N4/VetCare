import type { LazyRouteFunction, RouteObject } from 'react-router';

type PageModule = LazyRouteFunction<RouteObject>;

export const pages: Record<string, PageModule> = {
  '/': () => import('./features/dashboard/DashboardPage'),
  '/programari': () => import('./features/programari/ProgramariPage'),
  '/consultatii': () => import('./features/consultatii/ConsultatiiPage'),
  '/facturi': () => import('./features/facturi/FacturiPage'),
  '/proprietari': () => import('./features/proprietari/ProprietariPage'),
  '/animale': () => import('./features/animale/AnimalePage'),
  '/vaccinari': () => import('./features/vaccinari/VaccinariPage'),
  '/medici': () => import('./features/medici/MediciPage'),
  '/servicii': () => import('./features/servicii/ServiciiPage'),
  '/medicamente': () => import('./features/medicamente/MedicamentePage'),
  '/rapoarte/rapeluri': () => import('./features/rapoarte/RapeluriPage'),
  '/rapoarte/incasari': () => import('./features/rapoarte/IncasariPage'),
  '/rapoarte/ocupare': () => import('./features/rapoarte/OcuparePage'),
  '/rapoarte/stoc': () => import('./features/rapoarte/StocPage'),
  '/rapoarte/specii': () => import('./features/rapoarte/StatisticiSpeciiPage'),
  '/administrare/utilizatori': () => import('./features/administrare/UtilizatoriPage'),
  '/administrare/specii': () => import('./features/administrare/SpeciiPage'),
};
