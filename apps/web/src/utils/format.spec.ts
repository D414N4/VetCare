import { describe, expect, it } from 'vitest';
import {
  formatAge,
  formatDate,
  formatDateTime,
  formatLongDate,
  formatMedic,
  formatMoney,
  formatMonth,
  formatNumber,
  formatPercent,
  formatPersonName,
  formatPhone,
  formatQuantity,
  formatRelativeDays,
  formatTime,
} from './format';

describe('Formatarea interfeței în limba română', () => {
  it('afișează bani, numere, procente și cantități fără zerouri inutile', () => {
    expect(formatMoney(1234.5)).toBe('1.234,50 lei');
    expect(formatNumber(2.5, 2)).toBe('2,5');
    expect(formatNumber(2, 2)).toBe('2');
    expect(formatPercent(12.5)).toBe('12,5%');
    expect(formatQuantity(14, 'buc')).toBe('14 buc');
    expect(formatQuantity(2.5, 'ml')).toBe('2,5 ml');
  });
  it('păstrează zilele calendaristice și convertește ISO în fusul României', () => {
    expect(formatDate('2026-11-10')).toBe('10.11.2026');
    expect(formatDateTime('2026-11-10T07:30:00Z')).toBe('10.11.2026 09:30');
    expect(formatTime('2026-07-10T07:30:00Z')).toBe('10:30');
    expect(formatDate('2026-11-09T23:30:00Z')).toBe('10.11.2026');
  });
  it('scrie lunile și zilele cu minusculă, ca în ortografia românească', () => {
    expect(formatMonth('2026-11')).toBe('nov. 2026');
    expect(formatMonth('2026-05')).toBe('mai 2026');
    expect(formatLongDate('2026-11-11')).toBe('Miercuri, 11 noiembrie 2026');
  });
  it.each([
    [0, 'azi'],
    [1, 'mâine'],
    [-1, 'ieri'],
    [5, 'în 5 zile'],
    [-3, 'acum 3 zile'],
    [19, 'în 19 zile'],
    [-78, 'acum 78 de zile'],
    [101, 'în 101 zile'],
    [120, 'în 120 de zile'],
  ])('formatează diferența de %s zile', (days, text) => {
    expect(formatRelativeDays(days)).toBe(text);
  });
  it.each([
    ['2023-08-01', '2026-11-10', '3 ani și 3 luni'],
    ['2026-06-01', '2026-11-10', '5 luni'],
    ['2026-10-29', '2026-11-10', '12 zile'],
    ['2025-11-10', '2026-11-10', '1 an'],
    ['2006-01-10', '2026-11-10', '20 de ani și 10 luni'],
    ['2026-10-15', '2026-11-10', '26 de zile'],
    ['2026-10-10', '2026-11-10', '1 lună'],
    ['2026-11-09', '2026-11-10', '1 zi'],
    ['2026-11-10', '2026-11-10', '0 zile'],
  ])('formatează vârsta pentru %s', (birth, today, expected) => {
    expect(formatAge(birth, today)).toBe(expected);
  });
  it('formatează persoane, medici și telefoane', () => {
    expect(formatPersonName('Popescu', 'Ana')).toBe('Ana Popescu');
    expect(formatMedic({ nume: 'Popescu', prenume: 'Ana' })).toBe('Dr. Ana Popescu');
    expect(formatPhone('0722123456')).toBe('0722 123 456');
    expect(formatPhone('+40722123456')).toBe('+40722123456');
  });
});
