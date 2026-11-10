import { types } from 'pg';
import { decimalTransformer } from './decimal.transformer';
import { toNumber } from '../common/numeric';

describe('Conversiile PostgreSQL', () => {
  it('transformă numeric în number, păstrând null și undefined', () => {
    expect(decimalTransformer.from('1234.50')).toBe(1234.5);
    expect(decimalTransformer.from(null)).toBeNull();
    expect(decimalTransformer.from(undefined)).toBeUndefined();
    expect(decimalTransformer.to(12.5)).toBe(12.5);
    expect(toNumber('1234.50')).toBe(1234.5);
    expect(toNumber('10.08')).toBe(10.08);
    expect(() => toNumber('')).toThrow('Valoare numerică invalidă.');
  });

  it('păstrează datele calendaristice ca text în driver', () => {
    expect(types.getTypeParser(types.builtins.DATE)('2026-11-20')).toBe('2026-11-20');
  });
});
