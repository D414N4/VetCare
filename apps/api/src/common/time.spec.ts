import {
  clinicDateTime,
  clinicDayBounds,
  isValidDay,
  isValidSlot,
  isWithinBusinessHours,
  toClinicDate,
  validateDateRange,
} from './time';

describe('Timpul clinicii', () => {
  it.each([
    ['08:59', 15, false],
    ['09:00', 30, true],
    ['16:45', 15, true],
    ['17:00', 15, false],
    ['16:45', 30, false],
  ])('BR-10: verifică granița %s + %i minute', (time, duration, expected) => {
    expect(isWithinBusinessHours(clinicDateTime('2026-11-10', time), duration)).toBe(expected);
  });

  it('BR-10: respinge weekendul și traversarea zilei', () => {
    expect(isWithinBusinessHours('dată invalidă', 30)).toBe(false);
    expect(isWithinBusinessHours(clinicDateTime('2026-11-14', '09:00'), 30)).toBe(false);
    expect(isWithinBusinessHours(clinicDateTime('2026-11-10', '16:00'), 600)).toBe(false);
  });

  it('BR-11: impune sloturile și durata clinicii', () => {
    expect(isValidSlot('2026-11-10T07:15:00Z', 30)).toBe(true);
    expect(isValidSlot('2026-11-10T07:16:00Z', 30)).toBe(false);
    expect(isValidSlot('2026-11-10T07:15:01Z', 30)).toBe(false);
    expect(isValidSlot('2026-11-10T07:15:00Z', 14)).toBe(false);
    expect(isValidSlot('2026-11-10T07:15:00Z', 255)).toBe(false);
  });

  it('păstrează ziua și ora României independent de fusul serverului', () => {
    expect(toClinicDate('2026-11-09T22:30:00Z')).toBe('2026-11-10');
    expect(clinicDateTime('2026-07-01', '09:00').toISOString()).toBe('2026-07-01T06:00:00.000Z');
    expect(clinicDateTime('2026-11-10', '09:00').toISOString()).toBe('2026-11-10T07:00:00.000Z');
  });

  it('calculează zilele de 23 și 25 de ore la schimbarea orei', () => {
    const spring = clinicDayBounds('2026-03-29');
    const autumn = clinicDayBounds('2026-10-25');
    expect((spring.end.getTime() - spring.start.getTime()) / 3_600_000).toBe(23);
    expect((autumn.end.getTime() - autumn.start.getTime()) / 3_600_000).toBe(25);
  });

  it('validează zile reale și limita inclusivă de 62 de zile', () => {
    expect(isValidDay('2026-02-31')).toBe(false);
    expect(isValidDay('2028-02-29')).toBe(true);
    expect(() => validateDateRange('2026-01-01', '2026-03-03', 62)).not.toThrow();
    expect(() => validateDateRange('2026-01-01', '2026-03-04', 62)).toThrow();
  });
});
