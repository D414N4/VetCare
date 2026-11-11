import { describe, expect, it } from 'vitest';
import { buildCsv, csvCell } from './csv';

describe('Export CSV pentru Excel în română', () => {
  it('include BOM, separator punct și virgulă și CRLF inclusiv la ultima linie', () => {
    expect(
      buildCsv(
        [
          { header: 'Nume', value: (row: string) => row },
          { header: 'Activ', value: () => true },
        ],
        ['Ștefan'],
      ),
    ).toBe('\uFEFFNume;Activ\r\nȘtefan;Da\r\n');
  });
  it('dublează ghilimelele și protejează separatorul și liniile noi', () => {
    expect(csvCell('a;"b"\nc')).toBe('"a;""b""\nc"');
    expect(csvCell('a\rb')).toBe('"a\rb"');
    expect(csvCell('a,b')).toBe('a,b');
  });
  it('formatează numere, date, boolean și null', () => {
    expect(csvCell(1234.5)).toBe('1234,50');
    expect(csvCell(-12.5)).toBe('-12,50');
    expect(csvCell(0.333)).toBe('0,33');
    expect(csvCell(42)).toBe('42');
    expect(csvCell(12345)).toBe('12345');
    expect(csvCell(true)).toBe('Da');
    expect(csvCell(false)).toBe('Nu');
    expect(csvCell(null)).toBe('');
    expect(csvCell('2026-11-10')).toBe('10.11.2026');
    expect(csvCell('2026-11-09T23:30:00Z')).toBe('10.11.2026');
  });
  it.each(['=SUM(A1)', '+1', '-1', '@cmd', '\t=1', ' \r+1'])(
    'neutralizează formula din șirul %s',
    (value) => {
      expect(csvCell(value).replace(/^"/, '')).toContain(`'${value}`);
    },
  );
  it('poate exporta doar antetele când lista e goală', () => {
    expect(buildCsv([{ header: 'Dată', value: () => '' }], [])).toBe('\uFEFFDată\r\n');
  });
});
