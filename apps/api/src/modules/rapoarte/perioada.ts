import { BadRequestException } from '@nestjs/common';
import type { PerioadaRaportDto } from '@vetcare/shared';
import { addClinicDays, dayjs } from '../../common/time';

export const PERIOADA_INVERSATA = 'Data de sfârșit trebuie să fie după data de început.';
export const PERIOADA_PREA_LUNGA = 'Perioada maximă este de un an.';
export const ZILE_MAXIME_PERIOADA = 366;

const FORMAT = 'YYYY-MM-DD';
const day = (value: string) => dayjs.utc(value, FORMAT, true);

/** Numărul de zile ale perioadei, cu ambele capete incluse. */
export const periodDays = ({ de, pana }: PerioadaRaportDto) => day(pana).diff(day(de), 'day') + 1;

/**
 * Completează capetele lipsă cu valorile implicite ale raportului și aplică regulile comune
 * din docs/RAPOARTE.md (zile inclusive, cel mult 366).
 */
export function resolvePeriod(
  query: { de?: string; pana?: string },
  defaults: PerioadaRaportDto,
): PerioadaRaportDto {
  const perioada = { de: query.de ?? defaults.de, pana: query.pana ?? defaults.pana };
  if (perioada.pana < perioada.de) throw new BadRequestException(PERIOADA_INVERSATA);
  if (periodDays(perioada) > ZILE_MAXIME_PERIOADA)
    throw new BadRequestException(PERIOADA_PREA_LUNGA);
  return perioada;
}

/** Prima zi a lunii de acum 5 luni: împreună cu luna curentă, 6 luni calendaristice. */
export const firstDayFiveMonthsBefore = (today: string) =>
  day(today).subtract(5, 'month').startOf('month').format(FORMAT);

/** R3: ultimele 6 luni calendaristice, până azi. */
export const defaultIncasari = (today: string): PerioadaRaportDto => ({
  de: firstDayFiveMonthsBefore(today),
  pana: today,
});

/** R4: luna curentă, de la prima la ultima zi. */
export const defaultOcupare = (today: string): PerioadaRaportDto => ({
  de: day(today).startOf('month').format(FORMAT),
  pana: day(today).endOf('month').format(FORMAT),
});

/** R5: ultimele 30 de zile (azi − 29 → azi). */
export const defaultStoc = (today: string): PerioadaRaportDto => ({
  de: addClinicDays(today, -29),
  pana: today,
});

/** R6: ultimele 12 luni (azi − 1 an + 1 zi → azi). */
export const defaultSpecii = (today: string): PerioadaRaportDto => ({
  de: day(today).subtract(1, 'year').add(1, 'day').format(FORMAT),
  pana: today,
});

/** R3: perioada de aceeași lungime, imediat dinainte. */
export function previousPeriod(perioada: PerioadaRaportDto): PerioadaRaportDto {
  return {
    de: addClinicDays(perioada.de, -periodDays(perioada)),
    pana: addClinicDays(perioada.de, -1),
  };
}

/** R4: zilele luni–vineri din perioadă. */
export function workingDays(perioada: PerioadaRaportDto): number {
  let count = 0;
  for (let date = day(perioada.de); !date.isAfter(day(perioada.pana)); date = date.add(1, 'day'))
    if (date.isoWeekday() < 6) count += 1;
  return count;
}
