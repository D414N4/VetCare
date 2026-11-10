import dayjs, { type ConfigType } from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import isoWeek from 'dayjs/plugin/isoWeek';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import 'dayjs/locale/ro';
import { FUS_ORAR, PROGRAM_CLINICA } from '@vetcare/shared';
import { BadRequestException } from '@nestjs/common';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(isoWeek);
dayjs.extend(customParseFormat);
dayjs.locale('ro');

export function clinicTime(value?: ConfigType) {
  return dayjs(value).tz(FUS_ORAR);
}

export function todayInClinic(): string {
  return clinicTime().format('YYYY-MM-DD');
}

export function toClinicDate(value: ConfigType): string {
  return clinicTime(value).format('YYYY-MM-DD');
}

export function isValidDay(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && dayjs.utc(value, 'YYYY-MM-DD', true).isValid();
}

export function addClinicDays(date: string, days: number): string {
  return dayjs.utc(date, 'YYYY-MM-DD', true).add(days, 'day').format('YYYY-MM-DD');
}

export function clinicDateTime(date: string, time = '00:00') {
  return dayjs.tz(`${date} ${time}`, 'YYYY-MM-DD HH:mm', FUS_ORAR);
}

export function clinicDayBounds(date: string): { start: Date; end: Date } {
  if (!isValidDay(date)) throw new BadRequestException('Data nu este validă.');
  return {
    start: clinicDateTime(date).toDate(),
    end: clinicDateTime(addClinicDays(date, 1)).toDate(),
  };
}

export function isValidSlot(start: ConfigType, duration: number): boolean {
  const date = clinicTime(start);
  return (
    date.isValid() &&
    date.minute() % PROGRAM_CLINICA.pasMinute === 0 &&
    date.second() === 0 &&
    date.millisecond() === 0 &&
    Number.isInteger(duration) &&
    duration >= PROGRAM_CLINICA.durataMin &&
    duration <= PROGRAM_CLINICA.durataMax &&
    duration % PROGRAM_CLINICA.pasMinute === 0
  );
}

export function isWithinBusinessHours(start: ConfigType, duration: number): boolean {
  const date = clinicTime(start);
  if (!date.isValid() || !Number.isFinite(duration)) return false;
  const end = date.add(duration, 'minute');
  const opening = clinicDateTime(date.format('YYYY-MM-DD'), PROGRAM_CLINICA.oraStart);
  const closing = clinicDateTime(date.format('YYYY-MM-DD'), PROGRAM_CLINICA.oraSfarsit);
  return (
    date.isValid() &&
    date.isoWeekday() <= 5 &&
    duration > 0 &&
    date.format('YYYY-MM-DD') === end.format('YYYY-MM-DD') &&
    date.valueOf() >= opening.valueOf() &&
    end.valueOf() <= closing.valueOf()
  );
}

export function validateDateRange(de?: string, pana?: string, maxDays?: number): void {
  if ((de && !isValidDay(de)) || (pana && !isValidDay(pana))) {
    throw new BadRequestException('Perioada nu este validă.');
  }
  if (
    de &&
    pana &&
    (de > pana || (maxDays !== undefined && dayjs.utc(pana).diff(dayjs.utc(de), 'day') >= maxDays))
  ) {
    throw new BadRequestException(
      maxDays
        ? `Perioada trebuie să fie de cel mult ${maxDays} de zile.`
        : 'Data de început trebuie să fie înaintea datei de sfârșit.',
    );
  }
}

export { dayjs };
