import { afterEach, describe, expect, it, vi } from 'vitest';
import { calendarDay } from './dates';
import { formatAge } from './format';

/** Decalajul `getTimezoneOffset()` din ianuarie confirmă că fusul procesului chiar s-a schimbat. */
const BROWSER_ZONES = {
  'Europe/Bucharest': -120,
  'America/New_York': 300,
  'America/Los_Angeles': 480,
  'Australia/Sydney': -660,
  'Asia/Tokyo': -540,
  UTC: 0,
};
const day = (value: string) => calendarDay(value).format('YYYY-MM-DD');

describe('calendarDay', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(Object.entries(BROWSER_ZONES))(
    'calculează zilele clinicii la fel în browserul din %s',
    (zone, januaryOffset) => {
      vi.stubEnv('TZ', zone);
      expect(new Date('2026-01-15T12:00:00Z').getTimezoneOffset()).toBe(januaryOffset);
      expect(day('2026-11-10T22:30:00.000Z')).toBe('2026-11-11');
      expect(calendarDay('2025-10-15').add(1, 'year').format('YYYY-MM-DD')).toBe('2026-10-15');
      expect(calendarDay('2025-10-05').add(21, 'day').format('YYYY-MM-DD')).toBe('2025-10-26');
      expect(
        calendarDay('2026-11-11').subtract(1, 'month').endOf('month').format('YYYY-MM-DD'),
      ).toBe('2026-10-31');
      expect(calendarDay('2026-10-28').endOf('month').format('YYYY-MM-DD')).toBe('2026-10-31');
      expect(formatAge('2026-10-15', '2026-11-10')).toBe('26 de zile');
      expect(formatAge('2020-04-01', '2026-11-10')).toBe('6 ani și 7 luni');
    },
  );
});
