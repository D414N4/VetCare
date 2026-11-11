import type { ConfigType } from 'dayjs';
import { clinicTime, dayjs } from '../../common/time';

const money = new Intl.NumberFormat('ro-RO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const quantity = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 2 });

export const pdfMoney = (value: number) => money.format(value);
export const pdfQuantity = (value: number) => quantity.format(value);
export const pdfDate = (value: ConfigType) => clinicTime(value).format('DD.MM.YYYY');
export const pdfDateTime = (value: ConfigType) => clinicTime(value).format('DD.MM.YYYY HH:mm');
export const pdfPhone = (value: string) => value.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3');
export const pdfPerson = (person: { nume: string; prenume: string }) =>
  `${person.prenume} ${person.nume}`;
/** Coloanele `date` sunt text `YYYY-MM-DD`; nu trec prin fusul orar. */
export const pdfDay = (value: string) => value.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3.$2.$1');
export const pdfBoolean = (value: boolean) => (value ? 'Da' : 'Nu');

/** Acordul numeralului, ca `formatCount` din web: „1 zi”, „19 zile”, „20 de zile”, „101 zile”. */
export function pdfCount(value: number, singular: string, plural: string): string {
  if (Math.abs(value) === 1) return `${pdfQuantity(value)} ${singular}`;
  const rest = Math.abs(value) % 100;
  const de = rest >= 20 || (rest === 0 && value !== 0) ? 'de ' : '';
  return `${pdfQuantity(value)} ${de}${plural}`;
}

/** Aceeași regulă ca `formatAge` din web: „3 ani și 2 luni”, „5 luni”, „12 zile”. */
export function pdfAge(birth: string, today: string): string {
  const start = dayjs.utc(birth, 'YYYY-MM-DD', true);
  const end = dayjs.utc(today, 'YYYY-MM-DD', true);
  const years = Math.max(0, end.diff(start, 'year'));
  const months = Math.max(0, end.diff(start.add(years, 'year'), 'month'));
  const yearText = pdfCount(years, 'an', 'ani');
  const monthText = pdfCount(months, 'lună', 'luni');
  if (years) return months ? `${yearText} și ${monthText}` : yearText;
  if (months) return monthText;
  return pdfCount(Math.max(0, end.diff(start, 'day')), 'zi', 'zile');
}
