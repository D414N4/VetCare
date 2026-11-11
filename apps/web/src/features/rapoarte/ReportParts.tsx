import { useState, type ReactNode } from 'react';
import { Card, Group, SimpleGrid, Skeleton, Stack, Title } from '@mantine/core';
import { DateRangeFilter, type DateRange, type DateRangePreset } from '../../components';
import { formatNumber } from '../../utils/format';
import type { PeriodParams } from './api';

/** Stilul comun al graficelor, lizibil în ambele teme (docs/UI.md §2). */
export const chartTooltip = {
  contentStyle: {
    backgroundColor: 'var(--mantine-color-body)',
    border: '1px solid var(--mantine-color-default-border)',
    borderRadius: 8,
  },
  labelStyle: { color: 'var(--mantine-color-text)' },
  cursor: { fill: 'var(--mantine-color-default-hover)' },
  separator: ': ',
};
export const chartAxis = {
  tick: { fill: 'var(--mantine-color-dimmed)', fontSize: 12 },
  stroke: 'var(--mantine-color-default-border)',
};
export const chartGrid = {
  strokeDasharray: '3 3',
  stroke: 'var(--mantine-color-default-border)',
};
export const chartLegend = {
  wrapperStyle: { color: 'var(--mantine-color-text)', fontSize: 13 },
  // Recharts sortează implicit legenda alfabetic; păstrăm ordinea datelor.
  itemSorter: null,
};
export const numberTick = (value: number) => formatNumber(value, 0);

/**
 * Ce se întâmplă la o schimbare a intervalului: doar prima dată aleasă rămâne ciornă locală;
 * ciorna abandonată (Mantine golește intervalul început la închiderea selectorului) păstrează
 * perioada aplicată; un interval complet sau golirea câmpului se aplică.
 */
export function periodFilterChange(
  draft: DateRange | null,
  [de, pana]: DateRange,
): { draft: DateRange | null; apply?: PeriodParams } {
  if ((de === null) !== (pana === null)) return { draft: [de, pana] };
  if (draft && de === null && pana === null) return { draft: null };
  return { draft: null, apply: de && pana ? { de, pana } : {} };
}

/**
 * Intervalul raportului. Fără `de`/`pana` în URL afișează perioada implicită întoarsă de API.
 * Un interval început (doar prima dată aleasă) rămâne local până la alegerea celei de-a doua.
 */
export function ReportPeriodFilter({
  value,
  applied,
  presets,
  onChange,
  label = 'Perioadă',
}: {
  value: PeriodParams;
  applied?: { de: string; pana: string };
  presets: DateRangePreset[];
  onChange: (value: PeriodParams) => void;
  label?: string;
}) {
  const [draft, setDraft] = useState<DateRange | null>(null);
  const shown: DateRange = draft ?? [
    value.de ?? applied?.de ?? null,
    value.pana ?? applied?.pana ?? null,
  ];
  return (
    <DateRangeFilter
      label={label}
      value={shown}
      presets={presets}
      onChange={(range) => {
        const next = periodFilterChange(draft, range);
        setDraft(next.draft);
        if (next.apply) onChange(next.apply);
      }}
    />
  );
}

export function ReportSection({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card>
      <Stack>
        <Group justify="space-between" gap="xs">
          <Title order={3} size="h4">
            {title}
          </Title>
          {actions}
        </Group>
        {children}
      </Stack>
    </Card>
  );
}

export function ReportSkeleton({ kpis = 4 }: { kpis?: number }) {
  return (
    <Stack aria-busy="true">
      <SimpleGrid cols={{ base: 1, sm: 2, lg: kpis }}>
        {Array.from({ length: kpis }, (_, index) => (
          <Skeleton key={index} h={110} />
        ))}
      </SimpleGrid>
      <Skeleton h={340} />
      <Skeleton h={240} />
    </Stack>
  );
}
