import { BadRequestException } from '@nestjs/common';
import {
  defaultIncasari,
  defaultOcupare,
  defaultSpecii,
  defaultStoc,
  firstDayFiveMonthsBefore,
  PERIOADA_INVERSATA,
  PERIOADA_PREA_LUNGA,
  periodDays,
  previousPeriod,
  resolvePeriod,
  workingDays,
} from './perioada';

const AZI = '2026-11-11';

function rejection(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    return (error as BadRequestException).message;
  }
  throw new Error('Perioada trebuia refuzată.');
}

describe('Rapoarte: perioadele (docs/RAPOARTE.md, reguli comune)', () => {
  it('valorile implicite ale fiecărui raport', () => {
    expect(defaultIncasari(AZI)).toEqual({ de: '2026-06-01', pana: AZI });
    expect(defaultOcupare(AZI)).toEqual({ de: '2026-11-01', pana: '2026-11-30' });
    expect(defaultStoc(AZI)).toEqual({ de: '2026-10-13', pana: AZI });
    expect(defaultSpecii(AZI)).toEqual({ de: '2025-11-12', pana: AZI });
    expect(periodDays(defaultStoc(AZI))).toBe(30);
    expect(periodDays(defaultSpecii(AZI))).toBe(365);
  });

  it('R3: 6 luni calendaristice, inclusiv peste schimbarea anului', () => {
    expect(firstDayFiveMonthsBefore('2026-03-31')).toBe('2025-10-01');
    expect(firstDayFiveMonthsBefore('2026-01-01')).toBe('2025-08-01');
  });

  it('R4: luna curentă se termină în ultima zi, inclusiv în februarie bisect', () => {
    expect(defaultOcupare('2028-02-10')).toEqual({ de: '2028-02-01', pana: '2028-02-29' });
  });

  it('R6: ultimele 12 luni după 29 februarie rămân sub limita de un an', () => {
    const perioada = defaultSpecii('2028-02-29');
    expect(perioada).toEqual({ de: '2027-03-01', pana: '2028-02-29' });
    expect(resolvePeriod({}, perioada)).toEqual(perioada);
  });

  it('completează doar capătul lipsă cu valoarea implicită', () => {
    const defaults = { de: '2026-11-01', pana: '2026-11-30' };
    expect(resolvePeriod({ de: '2026-11-05' }, defaults)).toEqual({
      de: '2026-11-05',
      pana: '2026-11-30',
    });
    expect(resolvePeriod({ pana: '2026-11-10' }, defaults)).toEqual({
      de: '2026-11-01',
      pana: '2026-11-10',
    });
  });

  it('acceptă o singură zi (capete inclusive)', () => {
    const perioada = { de: AZI, pana: AZI };
    expect(resolvePeriod(perioada, defaultStoc(AZI))).toEqual(perioada);
    expect(periodDays(perioada)).toBe(1);
  });

  it('refuză perioada inversată cu mesajul din specificație', () => {
    expect(PERIOADA_INVERSATA).toBe('Data de sfârșit trebuie să fie după data de început.');
    expect(
      rejection(() => resolvePeriod({ de: '2026-05-02', pana: '2026-05-01' }, defaultStoc(AZI))),
    ).toBe(PERIOADA_INVERSATA);
    expect(rejection(() => resolvePeriod({ de: '2026-12-01' }, defaultStoc(AZI)))).toBe(
      PERIOADA_INVERSATA,
    );
  });

  it('acceptă cel mult 366 de zile, inclusiv într-un an bisect', () => {
    expect(PERIOADA_PREA_LUNGA).toBe('Perioada maximă este de un an.');
    const defaults = defaultStoc(AZI);
    expect(resolvePeriod({ de: '2025-01-01', pana: '2026-01-01' }, defaults)).toBeTruthy();
    expect(resolvePeriod({ de: '2024-01-01', pana: '2024-12-31' }, defaults)).toBeTruthy();
    expect(rejection(() => resolvePeriod({ de: '2025-01-01', pana: '2026-01-02' }, defaults))).toBe(
      PERIOADA_PREA_LUNGA,
    );
    expect(rejection(() => resolvePeriod({ de: '2024-01-01', pana: '2025-01-01' }, defaults))).toBe(
      PERIOADA_PREA_LUNGA,
    );
  });

  it('R3: perioada anterioară are aceeași lungime și se termină în ziua dinainte', () => {
    expect(previousPeriod({ de: '2026-11-01', pana: '2026-11-30' })).toEqual({
      de: '2026-10-02',
      pana: '2026-10-31',
    });
    expect(previousPeriod({ de: '2026-06-01', pana: AZI })).toEqual({
      de: '2025-12-19',
      pana: '2026-05-31',
    });
    expect(previousPeriod({ de: AZI, pana: AZI })).toEqual({
      de: '2026-11-10',
      pana: '2026-11-10',
    });
  });

  it('R4: zilele lucrătoare sunt luni–vineri, cu ambele capete incluse', () => {
    expect(workingDays({ de: '2026-11-01', pana: '2026-11-30' })).toBe(21);
    expect(workingDays({ de: '2026-11-07', pana: '2026-11-08' })).toBe(0);
    expect(workingDays({ de: '2026-11-09', pana: '2026-11-09' })).toBe(1);
    expect(workingDays({ de: '2026-11-09', pana: '2026-11-15' })).toBe(5);
  });
});
