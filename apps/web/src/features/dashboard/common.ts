import type { Rol } from '@vetcare/shared';
import { formatNumber } from '../../utils/format';

export const DASHBOARD_REFRESH_MS = 60_000;

export function greeting(hour: number) {
  if (hour < 12) return 'Bună dimineața';
  if (hour < 18) return 'Bună ziua';
  return 'Bună seara';
}

/** Variația încasărilor față de luna trecută; null când luna trecută nu are încasări. */
export function monthVariation(current: number, previous: number) {
  if (previous <= 0) return null;
  const percent = ((current - previous) / previous) * 100;
  return {
    value: `${percent >= 0 ? '+' : ''}${formatNumber(percent, 1)}% față de luna trecută`,
    positive: percent >= 0,
  };
}

export const dashboardAccess = (rol: Rol | undefined) => ({
  billing: rol === 'admin' || rol === 'receptie',
  revenue: rol === 'admin',
  openConsultations: rol === 'admin' || rol === 'medic',
  bookingActions: rol === 'admin' || rol === 'receptie',
  emergency: rol === 'admin' || rol === 'medic',
});

export const dashboardLinks = {
  rapeluri: '/rapoarte/rapeluri?zile=7',
  facturiNeplatite: '/facturi?status=emisa&de=&pana=',
  deEmis: '/facturi?tab=de-emis',
  stocCritic: '/rapoarte/stoc?stareStoc=critic',
};
