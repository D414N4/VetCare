import type { StareRapel } from '@vetcare/shared';
import { clinicNow, dayjs } from '../../utils/dates';

/** Starea rapelului după data lui, cu pragul de 30 de zile din `v_vaccinari`. */
export function rapelStatus(date: string | null): Exclude<StareRapel, 'efectuat'> {
  if (!date) return 'fara';
  const today = clinicNow().format('YYYY-MM-DD');
  return date < today
    ? 'restant'
    : date <= dayjs(today).add(30, 'day').format('YYYY-MM-DD')
      ? 'curand'
      : 'valabil';
}
