import type { Dayjs } from 'dayjs';
import { useSearchParams } from 'react-router';
import type { RapelDto } from '@vetcare/shared';
import type { DateRangePreset } from '../../components';
import { calendarDay, clinicNow, dayjs } from '../../utils/dates';
import { formatNumber } from '../../utils/format';
import type { PeriodParams } from './api';

/** Culorile graficelor din docs/UI.md §2, ca variabile CSS ale temei Mantine. */
export const CHART_COLORS = [
  'teal-6',
  'blue-6',
  'grape-6',
  'orange-6',
  'cyan-6',
  'pink-6',
  'lime-7',
  'indigo-6',
  'yellow-7',
  'violet-6',
  'gray-6',
].map((shade) => `var(--mantine-color-${shade})`);
export const chartColor = (index: number) => CHART_COLORS[index % CHART_COLORS.length];

const FORMAT = 'YYYY-MM-DD';
export const isDay = (value: string | null): value is string =>
  !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && dayjs(value, FORMAT, true).isValid();

/** Perioada din URL; capetele lipsă sau invalide rămân la valorile implicite ale API-ului. */
export function readPeriod(search: URLSearchParams): PeriodParams {
  const de = search.get('de');
  const pana = search.get('pana');
  return { ...(isDay(de) ? { de } : {}), ...(isDay(pana) ? { pana } : {}) };
}
export function readPositiveInt(value: string | null, max = 2_147_483_647): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const number = Number(value);
  return number >= 1 && number <= max ? number : undefined;
}

/** Actualizează parametrii URL ai unui raport; valorile goale se elimină. */
export function useReportSearch() {
  const [search, setSearch] = useSearchParams();
  const update = (values: Record<string, string | string[] | null>) =>
    setSearch((previous) => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(values)) {
        next.delete(key);
        if (Array.isArray(value)) value.forEach((item) => next.append(key, item));
        else if (value) next.set(key, value);
      }
      return next;
    });
  return [search, update] as const;
}

const range = (de: Dayjs, pana: Dayjs): [string, string] => [
  de.format(FORMAT),
  pana.format(FORMAT),
];
/** R3: perioadele „curente” se opresc azi, ca în perioada implicită a API-ului. */
export function incasariPresets(today = clinicNow()): DateRangePreset[] {
  const day = calendarDay(today);
  const lastMonth = day.subtract(1, 'month');
  return [
    { label: 'Luna curentă', value: range(day.startOf('month'), day) },
    { label: 'Luna trecută', value: range(lastMonth.startOf('month'), lastMonth.endOf('month')) },
    { label: 'Ultimele 3 luni', value: range(day.subtract(2, 'month').startOf('month'), day) },
    { label: 'Ultimele 6 luni', value: range(day.subtract(5, 'month').startOf('month'), day) },
    { label: 'Anul curent', value: range(day.startOf('year'), day) },
  ];
}
/** R4: lunile întregi, pentru că ocuparea include și programările viitoare. */
export function ocuparePresets(today = clinicNow()): DateRangePreset[] {
  const day = calendarDay(today);
  const month = (value: Dayjs) => range(value.startOf('month'), value.endOf('month'));
  return [
    { label: 'Săptămâna curentă', value: range(day.startOf('isoWeek'), day.endOf('isoWeek')) },
    { label: 'Luna curentă', value: month(day) },
    { label: 'Luna trecută', value: month(day.subtract(1, 'month')) },
    { label: 'Luna viitoare', value: month(day.add(1, 'month')) },
  ];
}
/** R5: perioada de consum se termină azi. */
export function stocPresets(today = clinicNow()): DateRangePreset[] {
  const day = calendarDay(today);
  return [30, 60, 90].map((days) => ({
    label: `Ultimele ${days} de zile`,
    value: range(day.subtract(days - 1, 'day'), day),
  }));
}
export function speciiPresets(today = clinicNow()): DateRangePreset[] {
  const day = calendarDay(today);
  const lastYear = day.subtract(1, 'year');
  return [
    { label: 'Ultimele 12 luni', value: range(lastYear.add(1, 'day'), day) },
    { label: 'Ultimele 6 luni', value: range(day.subtract(6, 'month').add(1, 'day'), day) },
    { label: 'Anul curent', value: range(day.startOf('year'), day) },
    { label: 'Anul trecut', value: range(lastYear.startOf('year'), lastYear.endOf('year')) },
  ];
}

export const RAPEL_ORIZONTURI = [7, 14, 30, 60, 90] as const;
export interface RapelBucket {
  eticheta: string;
  nr: number;
  restante: boolean;
}
/**
 * R2: rapelurile pe săptămânile calendaristice (luni–duminică) din orizont, tăiate la azi și la
 * ultima zi; restanțele sunt grupate într-o singură bară „Restante”.
 */
export function rapelBuckets(
  items: Pick<RapelDto, 'dataRapel'>[],
  zile: number,
  includeRestante: boolean,
  today = clinicNow().format(FORMAT),
): RapelBucket[] {
  const start = dayjs(today, FORMAT);
  const end = start.add(zile, 'day');
  const buckets: (RapelBucket & { pana: string })[] = [];
  for (let week = start; !week.isAfter(end); week = week.startOf('isoWeek').add(1, 'week')) {
    const weekEnd = week.endOf('isoWeek').isAfter(end) ? end : week.endOf('isoWeek');
    buckets.push({
      eticheta: `${week.format('DD.MM')}–${weekEnd.format('DD.MM')}`,
      pana: weekEnd.format(FORMAT),
      nr: 0,
      restante: false,
    });
  }
  const overdue = { eticheta: 'Restante', nr: 0, restante: true };
  for (const item of items) {
    if (item.dataRapel < today) overdue.nr += 1;
    else {
      const bucket = buckets.find((candidate) => item.dataRapel <= candidate.pana);
      if (bucket) bucket.nr += 1;
    }
  }
  const weeks = buckets.map(({ eticheta, nr, restante }) => ({ eticheta, nr, restante }));
  return includeRestante ? [overdue, ...weeks] : weeks;
}
/** R2: badge-ul datei: restant roșu, cel mult 7 zile portocaliu, altfel neutru. */
export const rapelDateColor = (zileRamase: number) =>
  zileRamase < 0 ? 'red' : zileRamase <= 7 ? 'orange' : 'gray';

/** R4: verde sub 70%, portocaliu 70–90%, roșu peste 90%. */
export function occupancyColor(pct: number | null) {
  if (pct === null || pct < 70) return 'teal';
  return pct <= 90 ? 'orange' : 'red';
}
export const ZILE_SAPTAMANA = ['Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri'] as const;
export const formatPct = (value: number | null) =>
  value === null ? '—' : `${formatNumber(value, 1)}%`;

/** Variația față de perioada anterioară, cu semn; `null` când anteriorul e 0. */
export function periodVariation(pct: number | null) {
  if (pct === null) return undefined;
  return {
    value: `${pct > 0 ? '+' : ''}${formatNumber(pct, 1)}% față de perioada anterioară`,
    positive: pct >= 0,
  };
}
