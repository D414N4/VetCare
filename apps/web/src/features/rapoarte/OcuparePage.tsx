import { Card, Group, MultiSelect, Progress, SimpleGrid, Stack, Table, Text } from '@mantine/core';
import { Bar, BarChart, CartesianGrid, Legend, Tooltip, XAxis, YAxis } from 'recharts';
import type { OcupareDto } from '@vetcare/shared';
import {
  ChartCard,
  compactClass,
  EmptyState,
  ErrorState,
  ExportCsvButton,
  PageHeader,
} from '../../components';
import type { CsvColumn } from '../../utils/csv';
import { dayjs } from '../../utils/dates';
import { formatCount, formatNumber } from '../../utils/format';
import { useOcupare, type OcupareParams } from './api';
import {
  chartColor,
  formatPct,
  occupancyColor,
  ocuparePresets,
  readPeriod,
  readPositiveInt,
  useReportSearch,
  ZILE_SAPTAMANA,
} from './common';
import {
  chartAxis,
  chartGrid,
  chartLegend,
  chartTooltip,
  numberTick,
  ReportPeriodFilter,
  ReportSection,
  ReportSkeleton,
} from './ReportParts';

type MedicOcupare = OcupareDto['medici'][number];

export function readOcupareParams(search: URLSearchParams): OcupareParams {
  const medicId = [
    ...new Set(
      search
        .getAll('medicId')
        .map((value) => readPositiveInt(value))
        .filter((id): id is number => id !== undefined),
    ),
  ];
  return { ...readPeriod(search), ...(medicId.length ? { medicId } : {}) };
}

export const ocupareCsvColumns: CsvColumn<MedicOcupare>[] = [
  { header: 'Medic', value: (row) => row.medic },
  { header: 'Programări', value: (row) => row.total },
  { header: 'Efectuate', value: (row) => row.efectuate },
  { header: 'Programate', value: (row) => row.programate },
  { header: 'Anulate', value: (row) => row.anulate },
  { header: 'Neprezentări', value: (row) => row.neprezentari },
  { header: 'Minute ocupate', value: (row) => row.minuteOcupate },
  { header: 'Rata anulărilor (%)', value: (row) => row.rataAnularePct },
  { header: 'Rata neprezentărilor (%)', value: (row) => row.rataNeprezentarePct },
  { header: 'Grad de ocupare (%)', value: (row) => row.gradOcuparePct },
];

/** Săptămânile perioadei (data zilei de luni), cu programările fiecărui medic; lipsă = 0. */
export function weeklySeries(data: Pick<OcupareDto, 'perioada' | 'medici' | 'peSaptamani'>) {
  const end = dayjs(data.perioada.pana);
  const rows: Array<Record<string, string | number>> = [];
  for (
    let monday = dayjs(data.perioada.de).startOf('isoWeek');
    !monday.isAfter(end);
    monday = monday.add(1, 'week')
  ) {
    const saptamana = monday.format('YYYY-MM-DD');
    const row: Record<string, string | number> = { eticheta: `Săpt. ${monday.format('DD.MM')}` };
    for (const medic of data.medici) {
      row[`m${medic.medicId}`] =
        data.peSaptamani.find(
          (item) => item.saptamana === saptamana && item.medicId === medic.medicId,
        )?.total ?? 0;
    }
    rows.push(row);
  }
  return rows;
}
export const weekdaySeries = (rows: OcupareDto['peZileSaptamana']) =>
  ZILE_SAPTAMANA.map((zi, index) => ({
    zi,
    total: rows.find((row) => row.ziSaptamana === index + 1)?.total ?? 0,
  }));

function MedicCard({ medic }: { medic: MedicOcupare }) {
  const pct = medic.gradOcuparePct;
  return (
    <Card>
      <Stack gap="xs">
        <Text fw={600}>{medic.medic}</Text>
        <Group justify="space-between" gap="xs">
          <Text size="sm" c="dimmed">
            Grad de ocupare
          </Text>
          <Text size="sm" fw={600} c={occupancyColor(pct)}>
            {formatPct(pct)}
          </Text>
        </Group>
        <Progress
          value={Math.min(pct ?? 0, 100)}
          color={occupancyColor(pct)}
          aria-label={`Grad de ocupare ${medic.medic}`}
        />
        <Stack gap={4}>
          {(
            [
              ['Programări', formatNumber(medic.total, 0)],
              ['Rata anulărilor', formatPct(medic.rataAnularePct)],
              ['Rata neprezentărilor', formatPct(medic.rataNeprezentarePct)],
            ] as const
          ).map(([label, value]) => (
            <Group key={label} justify="space-between" gap="xs" wrap="nowrap">
              <Text size="sm" c="dimmed">
                {label}
              </Text>
              <Text size="sm" fw={600}>
                {value}
              </Text>
            </Group>
          ))}
        </Stack>
      </Stack>
    </Card>
  );
}

function OcupareTable({ rows }: { rows: MedicOcupare[] }) {
  return (
    <Table.ScrollContainer minWidth={900}>
      <Table highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Medic</Table.Th>
            <Table.Th ta="right">Programări</Table.Th>
            <Table.Th ta="right" className={compactClass('md')}>
              Efectuate
            </Table.Th>
            <Table.Th ta="right" className={compactClass('lg')}>
              Programate
            </Table.Th>
            <Table.Th ta="right" className={compactClass('lg')}>
              Anulate
            </Table.Th>
            <Table.Th ta="right" className={compactClass('lg')}>
              Neprezentări
            </Table.Th>
            <Table.Th ta="right" className={compactClass('lg')}>
              Minute ocupate
            </Table.Th>
            <Table.Th ta="right">Rata anulărilor</Table.Th>
            <Table.Th ta="right" className={compactClass('md')}>
              Rata neprezentărilor
            </Table.Th>
            <Table.Th ta="right">Grad de ocupare</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((row) => (
            <Table.Tr key={row.medicId}>
              <Table.Td style={{ whiteSpace: 'nowrap' }}>{row.medic}</Table.Td>
              <Table.Td ta="right">{formatNumber(row.total, 0)}</Table.Td>
              <Table.Td ta="right" className={compactClass('md')}>
                {formatNumber(row.efectuate, 0)}
              </Table.Td>
              <Table.Td ta="right" className={compactClass('lg')}>
                {formatNumber(row.programate, 0)}
              </Table.Td>
              <Table.Td ta="right" className={compactClass('lg')}>
                {formatNumber(row.anulate, 0)}
              </Table.Td>
              <Table.Td ta="right" className={compactClass('lg')}>
                {formatNumber(row.neprezentari, 0)}
              </Table.Td>
              <Table.Td ta="right" className={compactClass('lg')}>
                {formatNumber(row.minuteOcupate, 0)}
              </Table.Td>
              <Table.Td ta="right">{formatPct(row.rataAnularePct)}</Table.Td>
              <Table.Td ta="right" className={compactClass('md')}>
                {formatPct(row.rataNeprezentarePct)}
              </Table.Td>
              <Table.Td ta="right">
                <Text span fw={600} c={occupancyColor(row.gradOcuparePct)}>
                  {formatPct(row.gradOcuparePct)}
                </Text>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

export function Component() {
  const [search, update] = useReportSearch();
  const params = readOcupareParams(search);
  const period = readPeriod(search);
  const query = useOcupare(params);
  // Opțiunile și culorile medicilor vin din raportul nefiltrat, ca să rămână stabile la filtrare.
  const all = useOcupare(period);
  const doctors = [...(all.data?.medici ?? query.data?.medici ?? [])].sort(
    (a, b) => a.medicId - b.medicId,
  );
  const colorOf = (medicId: number) =>
    chartColor(
      Math.max(
        0,
        doctors.findIndex((doctor) => doctor.medicId === medicId),
      ),
    );
  const data = query.data;
  const weeks = data ? weeklySeries(data) : [];
  const weekdays = data ? weekdaySeries(data.peZileSaptamana) : [];
  return (
    <Stack>
      <PageHeader
        title="Ocuparea medicilor"
        description="Cât de încărcat e fiecare medic și cât se pierde prin anulări și neprezentări."
      />
      <Card>
        <Group align="end" gap="md">
          <ReportPeriodFilter
            value={period}
            applied={data?.perioada}
            presets={ocuparePresets()}
            onChange={({ de, pana }) => update({ de: de ?? null, pana: pana ?? null })}
          />
          <MultiSelect
            label="Medici"
            placeholder={params.medicId ? undefined : 'Toți medicii'}
            data={doctors.map((doctor) => ({
              value: String(doctor.medicId),
              label: doctor.medic,
            }))}
            value={(params.medicId ?? []).map(String)}
            onChange={(values) => update({ medicId: values })}
            clearable
            searchable
            nothingFoundMessage="Niciun medic găsit"
            miw={260}
          />
        </Group>
      </Card>
      {query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !data ? (
        <ReportSkeleton />
      ) : data.medici.length === 0 ? (
        <Card>
          <EmptyState text="Nu există medici pentru filtrele alese." />
        </Card>
      ) : (
        <>
          <Text size="sm" c="dimmed">
            {formatCount(data.zileLucratoare, 'zi lucrătoare', 'zile lucrătoare')} în perioadă, câte
            8 ore pe zi.
          </Text>
          <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }}>
            {data.medici.map((medic) => (
              <MedicCard key={medic.medicId} medic={medic} />
            ))}
          </SimpleGrid>
          <ChartCard title="Programări pe săptămâni" empty={data.peSaptamani.length === 0}>
            <BarChart data={weeks}>
              <CartesianGrid {...chartGrid} />
              <XAxis dataKey="eticheta" {...chartAxis} />
              <YAxis allowDecimals={false} width={40} tickFormatter={numberTick} {...chartAxis} />
              <Tooltip {...chartTooltip} />
              <Legend {...chartLegend} />
              {data.medici.map((medic) => (
                <Bar
                  key={medic.medicId}
                  dataKey={`m${medic.medicId}`}
                  name={medic.medic}
                  fill={colorOf(medic.medicId)}
                />
              ))}
            </BarChart>
          </ChartCard>
          <ChartCard
            title="Programări pe zilele săptămânii"
            empty={weekdays.every((row) => row.total === 0)}
          >
            <BarChart data={weekdays}>
              <CartesianGrid {...chartGrid} />
              <XAxis dataKey="zi" {...chartAxis} />
              <YAxis allowDecimals={false} width={40} tickFormatter={numberTick} {...chartAxis} />
              <Tooltip {...chartTooltip} />
              <Bar dataKey="total" name="Programări" fill={chartColor(1)} />
            </BarChart>
          </ChartCard>
          <ReportSection
            title="Detalii pe medici"
            actions={
              <ExportCsvButton
                filename="ocupare_medici"
                columns={ocupareCsvColumns}
                rows={data.medici}
              />
            }
          >
            <OcupareTable rows={data.medici} />
          </ReportSection>
        </>
      )}
    </Stack>
  );
}
