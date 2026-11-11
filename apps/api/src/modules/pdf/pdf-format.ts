import type { ConfigType } from 'dayjs';
import { clinicTime } from '../../common/time';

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
