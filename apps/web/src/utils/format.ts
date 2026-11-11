import type { MedicRef } from '@vetcare/shared';
import { calendarDay, clinicDate, clinicNow } from './dates';

export const formatNumber = (value: number, decimals = 2) =>
  new Intl.NumberFormat('ro-RO', { maximumFractionDigits: decimals }).format(value);
export const formatMoney = (value: number) =>
  `${new Intl.NumberFormat('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)} lei`;
export const formatDate = (value: string) => clinicDate(value).format('DD.MM.YYYY');
export const formatDateTime = (value: string) => clinicDate(value).format('DD.MM.YYYY HH:mm');
export const formatTime = (value: string) => clinicDate(value).format('HH:mm');
// Locale-ul `ro` din dayjs scrie lunile și zilele cu majusculă („Nov.”, „Miercuri”).
/** Luna `YYYY-MM` ca etichetă scurtă: „nov. 2026”. */
export const formatMonth = (luna: string) =>
  clinicDate(`${luna}-01`).format('MMM YYYY').toLocaleLowerCase('ro-RO');
/** Data completă: „Miercuri, 11 noiembrie 2026”. */
export function formatLongDate(value: string) {
  const text = clinicDate(value).format('dddd, D MMMM YYYY').toLocaleLowerCase('ro-RO');
  return text.charAt(0).toLocaleUpperCase('ro-RO') + text.slice(1);
}
/** Acordul numeralului: „1 zi”, „5 zile”, „20 de zile”, „101 zile”, „120 de zile”. */
export function formatCount(value: number, singular: string, plural: string) {
  const abs = Math.abs(value);
  if (abs === 1) return `${formatNumber(value, 0)} ${singular}`;
  const rest = abs % 100;
  const de = rest >= 20 || (rest === 0 && abs > 0) ? 'de ' : '';
  return `${formatNumber(value, 0)} ${de}${plural}`;
}
export function formatRelativeDays(value: number) {
  if (value === 0) return 'azi';
  if (value === 1) return 'mâine';
  if (value === -1) return 'ieri';
  const days = formatCount(Math.abs(value), 'zi', 'zile');
  return value > 0 ? `în ${days}` : `acum ${days}`;
}
export function formatAge(birth: string, today = clinicNow().format('YYYY-MM-DD')) {
  const start = calendarDay(birth);
  const end = calendarDay(today);
  const years = Math.max(0, end.diff(start, 'year'));
  const months = Math.max(0, end.diff(start.add(years, 'year'), 'month'));
  const yearText = formatCount(years, 'an', 'ani');
  const monthText = formatCount(months, 'lună', 'luni');
  if (years) return months ? `${yearText} și ${monthText}` : yearText;
  if (months) return monthText;
  return formatCount(Math.max(0, end.diff(start, 'day')), 'zi', 'zile');
}
export const formatPersonName = (nume: string, prenume: string) => `${prenume} ${nume}`.trim();
export const formatMedic = (medic: Pick<MedicRef, 'nume' | 'prenume'>) =>
  `Dr. ${formatPersonName(medic.nume, medic.prenume)}`;
export const formatPhone = (value: string) => value.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3');
export const formatQuantity = (value: number, unit: string) => `${formatNumber(value)} ${unit}`;
export const formatPercent = (value: number) => `${formatNumber(value)}%`;
