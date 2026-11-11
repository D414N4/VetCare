import dayjs, { type Dayjs } from 'dayjs';
import 'dayjs/locale/ro';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import relativeTime from 'dayjs/plugin/relativeTime';
import isoWeek from 'dayjs/plugin/isoWeek';
import { FUS_ORAR } from '@vetcare/shared';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(customParseFormat);
dayjs.extend(relativeTime);
dayjs.extend(isoWeek);
dayjs.locale('ro');

export { dayjs };
export const clinicNow = () => dayjs().tz(FUS_ORAR);
export const clinicDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? dayjs.tz(value, 'YYYY-MM-DD', FUS_ORAR)
    : dayjs(value).tz(FUS_ORAR);
/**
 * Ziua din calendarul clinicii ca dată UTC, pentru aritmetica pe zile, luni și ani (ca
 * `dayjs.utc` din API): pe obiectele `tz`, dayjs mută ziua când browserul are altă oră de vară.
 */
export function calendarDay(value: Dayjs | string = clinicNow()) {
  if (typeof value !== 'string') return dayjs.utc(value.format('YYYY-MM-DD'));
  return dayjs.utc(
    /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : clinicDate(value).format('YYYY-MM-DD'),
  );
}
