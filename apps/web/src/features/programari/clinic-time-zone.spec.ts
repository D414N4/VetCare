import { DateEnv } from '@fullcalendar/core/internal';
import { FUS_ORAR } from '@vetcare/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { calendarRange, calendarSelectionStart, clinicDay, validateInterval } from './calendar';
import { clinicTimeZonePlugin } from './clinic-time-zone';

function createDateEnv() {
  return new DateEnv({
    timeZone: FUS_ORAR,
    namedTimeZoneImpl: clinicTimeZonePlugin.namedTimeZonedImpl!,
    calendarSystem: 'gregory',
    locale: {
      codeArg: 'ro',
      codes: ['ro'],
      week: { dow: 1, doy: 4 },
      simpleNumberFormat: new Intl.NumberFormat('ro'),
      options: { weekText: 'Săpt.' } as ConstructorParameters<
        typeof DateEnv
      >[0]['locale']['options'],
    },
  });
}
afterEach(() => vi.useRealTimers());
describe('FullCalendar DateEnv cu dayjs în fusul clinicii, independent de browser', () => {
  it.each([
    ['2026-01-13', '2026-01-13T07:00:00.000Z', 120],
    ['2026-07-14', '2026-07-14T06:00:00.000Z', 180],
    ['2026-03-27', '2026-03-27T07:00:00.000Z', 120],
    ['2026-03-30', '2026-03-30T06:00:00.000Z', 180],
    ['2026-10-23', '2026-10-23T06:00:00.000Z', 180],
    ['2026-10-26', '2026-10-26T07:00:00.000Z', 120],
  ])('BR-10: %s afișează 09:00 și selectorul produce UTC real (%s)', (day, utc, offset) => {
    const env = createDateEnv();
    expect(env.canComputeOffset).toBe(true);
    expect(env.namedTimeZoneImpl).toBeDefined();
    const marker = env.createMarker(utc);
    expect(marker.toISOString()).toBe(`${day}T09:00:00.000Z`);
    expect(env.offsetForMarker(marker)).toBe(offset);
    expect(env.toDate(marker).toISOString()).toBe(utc);
    const selected = env.toDate(env.createMarker(`${day}T09:00:00`));
    expect(calendarSelectionStart(selected, false).toISOString()).toBe(utc);
    expect(validateInterval(selected, 30, new Date('2026-01-01T00:00:00Z'))).toBeNull();
  });
  it.each([
    ['2026-01-13', '2026-01-12T22:00:00.000Z', '2026-01-13T07:00:00.000Z'],
    ['2026-07-14', '2026-07-13T21:00:00.000Z', '2026-07-14T06:00:00.000Z'],
    ['2026-03-29', '2026-03-28T22:00:00.000Z', '2026-03-29T06:00:00.000Z'],
    ['2026-10-25', '2026-10-24T21:00:00.000Z', '2026-10-25T07:00:00.000Z'],
  ])(
    'allDay %s devine 09:00 în clinică, inclusiv în ziua schimbării orei',
    (day, midnight, opening) => {
      const env = createDateEnv();
      const selected = env.toDate(env.createMarker(day));
      expect(selected.toISOString()).toBe(midnight);
      expect(clinicDay(selected)).toBe(day);
      expect(calendarSelectionStart(selected, true).toISOString()).toBe(opening);
    },
  );
  it.each([
    ['2026-01-12', '2026-01-19', '2026-01-18'],
    ['2026-07-13', '2026-07-20', '2026-07-19'],
    ['2026-03-23', '2026-03-30', '2026-03-29'],
    ['2026-10-19', '2026-10-26', '2026-10-25'],
  ])(
    'intervalul calendarului %s→%s păstrează zilele clinicii și pana inclusiv',
    (start, end, inclusiveEnd) => {
      const env = createDateEnv();
      expect(
        calendarRange(env.toDate(env.createMarker(start)), env.toDate(env.createMarker(end))),
      ).toEqual({ de: start, pana: inclusiveEnd });
    },
  );
  it.each([
    ['2026-01-12T22:15:30.123Z', '2026-01-13T00:15:30.123Z'],
    ['2026-07-13T21:15:30.123Z', '2026-07-14T00:15:30.123Z'],
  ])('nowIndicator folosește momentul real %s, nu UTC-coercion', (now, clinicMarker) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(now));
    const env = createDateEnv();
    expect(env.createNowMarker().toISOString()).toBe(clinicMarker);
    expect(env.toDate(env.createNowMarker()).toISOString()).toBe(now);
  });
});
