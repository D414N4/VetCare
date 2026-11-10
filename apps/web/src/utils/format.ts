import type { MedicRef } from '@vetcare/shared';
import { clinicDate, clinicNow } from './dates';

export const formatNumber = (value: number, decimals = 2) =>
  new Intl.NumberFormat('ro-RO', { maximumFractionDigits: decimals }).format(value);
export const formatMoney = (value: number) =>
  `${new Intl.NumberFormat('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)} lei`;
export const formatDate = (value: string) => clinicDate(value).format('DD.MM.YYYY');
export const formatDateTime = (value: string) => clinicDate(value).format('DD.MM.YYYY HH:mm');
export const formatTime = (value: string) => clinicDate(value).format('HH:mm');
export function formatRelativeDays(value: number) {
  if (value === 0) return 'azi';
  if (value === 1) return 'mâine';
  if (value === -1) return 'ieri';
  return value > 0 ? `în ${value} zile` : `acum ${Math.abs(value)} zile`;
}
export function formatAge(birth: string, today = clinicNow().format('YYYY-MM-DD')) {
  const start = clinicDate(birth);
  const end = clinicDate(today);
  const years = Math.max(0, end.diff(start, 'year'));
  const months = Math.max(0, end.diff(start.add(years, 'year'), 'month'));
  const yearText = `${years} ${years === 1 ? 'an' : 'ani'}`;
  const monthText = `${months} ${months === 1 ? 'lună' : 'luni'}`;
  if (years) return months ? `${yearText} și ${monthText}` : yearText;
  if (months) return monthText;
  const days = Math.max(0, end.diff(start, 'day'));
  return `${days} ${days === 1 ? 'zi' : 'zile'}`;
}
export const formatPersonName = (nume: string, prenume: string) => `${prenume} ${nume}`.trim();
export const formatMedic = (medic: Pick<MedicRef, 'nume' | 'prenume'>) =>
  `Dr. ${formatPersonName(medic.nume, medic.prenume)}`;
export const formatPhone = (value: string) => value.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3');
export const formatQuantity = (value: number, unit: string) => `${formatNumber(value)} ${unit}`;
export const formatPercent = (value: number) => `${formatNumber(value)}%`;
