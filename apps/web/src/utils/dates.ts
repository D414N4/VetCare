import dayjs from 'dayjs';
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
