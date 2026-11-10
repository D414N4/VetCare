import { fakerRO as faker } from '@faker-js/faker';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { FUS_ORAR } from '@vetcare/shared';

dayjs.extend(utc);
dayjs.extend(timezone);

export const CLINIC_TIMEZONE = FUS_ORAR;

export interface SeedContext {
  rng: typeof faker;
  today: string;
  startDay: string;
  lastDay: string;
  inactiveDoctorFrom: string;
  inactivePatientFrom: string;
  now: Date;
  microchips: Set<string>;
}

export function shiftDay(day: string, days: number): string {
  return dayjs.utc(day).add(days, 'day').format('YYYY-MM-DD');
}

export function shiftMonth(day: string, months: number): string {
  return dayjs.utc(day).add(months, 'month').format('YYYY-MM-DD');
}

export function shiftYear(day: string, years: number): string {
  return dayjs.utc(day).add(years, 'year').format('YYYY-MM-DD');
}

export function dayDifference(later: string, earlier: string): number {
  return dayjs.utc(later).diff(dayjs.utc(earlier), 'day');
}

export function clinicDay(instant: Date): string {
  return dayjs(instant).tz(CLINIC_TIMEZONE).format('YYYY-MM-DD');
}

export function isWorkingDay(day: string): boolean {
  const weekday = dayjs.utc(day).day();
  return weekday > 0 && weekday < 6;
}

export function clinicTime(day: string, minutes: number): Date {
  const hour = String(Math.floor(minutes / 60)).padStart(2, '0');
  const minute = String(minutes % 60).padStart(2, '0');
  return dayjs.tz(`${day} ${hour}:${minute}`, CLINIC_TIMEZONE).toDate();
}

export function addMinutes(instant: Date, minutes: number): Date {
  return new Date(instant.getTime() + minutes * 60_000);
}

export function createSeedContext(clock = new Date()): SeedContext {
  faker.seed(2026);
  const today = clinicDay(clock);
  return {
    rng: faker,
    today,
    startDay: shiftMonth(today, -6),
    lastDay: shiftDay(today, 30),
    inactiveDoctorFrom: shiftMonth(today, -4),
    inactivePatientFrom: shiftMonth(today, -1),
    // Un instantaneu zilnic fix păstrează determinismul și demo-ul deschis inclusiv înainte de 09:00.
    now: clinicTime(today, 12 * 60),
    microchips: new Set<string>(),
  };
}

export function chance(context: SeedContext, probability: number): boolean {
  return context.rng.number.float({ min: 0, max: 1 }) < probability;
}

export function pick<T>(context: SeedContext, values: readonly T[]): T {
  if (values.length === 0) {
    throw new Error('Generatorul nu are valori eligibile.');
  }
  return context.rng.helpers.arrayElement(values);
}

export function weighted<T>(
  context: SeedContext,
  values: readonly { value: T; weight: number }[],
): T {
  return context.rng.helpers.weightedArrayElement([...values]);
}

export function shuffledFlags(context: SeedContext, total: number, count: number): boolean[] {
  return context.rng.helpers.shuffle(Array.from({ length: total }, (_, index) => index < count));
}

export function ascii(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function randomDay(context: SeedContext, first: string, last: string): string {
  return shiftDay(first, context.rng.number.int({ min: 0, max: dayDifference(last, first) }));
}

export function nextMicrochip(context: SeedContext): string {
  let value: string;
  do {
    value = `642${context.rng.string.numeric(12)}`;
  } while (context.microchips.has(value));
  context.microchips.add(value);
  return value;
}
