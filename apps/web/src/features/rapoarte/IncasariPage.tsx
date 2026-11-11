import { Card, Group, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core';
import { IconCash, IconFileInvoice, IconReceipt } from '@tabler/icons-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CATEGORIE_VENIT_LABELS, METODA_PLATA_LABELS, type IncasariDto } from '@vetcare/shared';
import {
  ChartCard,
  EmptyState,
  ErrorState,
  ExportCsvButton,
  KpiCard,
  Money,
  PageHeader,
} from '../../components';
import type { CsvColumn } from '../../utils/csv';
import { formatMoney, formatMonth, formatNumber } from '../../utils/format';
import { useIncasari } from './api';
import {
  chartColor,
  formatPct,
  incasariPresets,
  periodVariation,
  readPeriod,
  useReportSearch,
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

type Luna = IncasariDto['peLuni'][number];
type PeMedic = IncasariDto['peMedici'][number];
type PeCategorie = IncasariDto['peCategorii'][number];

export const categorieLabel = (categorie: PeCategorie['categorie']) =>
  CATEGORIE_VENIT_LABELS[categorie];

export const incasariLuniCsv: CsvColumn<Luna>[] = [
  { header: 'Luna', value: (row) => formatMonth(row.luna) },
  { header: 'Facturi', value: (row) => row.nrFacturi },
  { header: 'Total (lei)', value: (row) => row.total },
];
export const incasariMediciCsv: CsvColumn<PeMedic>[] = [
  { header: 'Medic', value: (row) => row.medic },
  { header: 'Facturi', value: (row) => row.nrFacturi },
  { header: 'Total (lei)', value: (row) => row.total },
  { header: 'Procent (%)', value: (row) => row.procent },
];
export const incasariCategoriiCsv: CsvColumn<PeCategorie>[] = [
  { header: 'Categorie', value: (row) => categorieLabel(row.categorie) },
  { header: 'Total (lei)', value: (row) => row.total },
  { header: 'Procent (%)', value: (row) => row.procent },
];

const moneyTooltip = (value: unknown) => formatMoney(Number(value));

function MediciSection({ rows }: { rows: PeMedic[] }) {
  return (
    <ReportSection
      title="Pe medici"
      actions={
        <ExportCsvButton filename="incasari_medici" columns={incasariMediciCsv} rows={rows} />
      }
    >
      {rows.length === 0 ? (
        <EmptyState text="Nu există date pentru perioada aleasă." />
      ) : (
        <SimpleGrid cols={{ base: 1, lg: 2 }}>
          <ResponsiveContainer width="100%" height={Math.max(160, rows.length * 44)}>
            <BarChart data={rows} layout="vertical" margin={{ left: 8, right: 16 }}>
              <CartesianGrid {...chartGrid} />
              <XAxis type="number" tickFormatter={numberTick} {...chartAxis} />
              <YAxis type="category" dataKey="medic" width={130} {...chartAxis} />
              <Tooltip {...chartTooltip} formatter={moneyTooltip} />
              <Bar dataKey="total" name="Încasări" fill={chartColor(0)} />
            </BarChart>
          </ResponsiveContainer>
          <Table.ScrollContainer minWidth={420}>
            <Table>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Medic</Table.Th>
                  <Table.Th ta="right">Facturi</Table.Th>
                  <Table.Th ta="right">Total</Table.Th>
                  <Table.Th ta="right">Procent</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {rows.map((row) => (
                  <Table.Tr key={row.medicId}>
                    <Table.Td style={{ whiteSpace: 'nowrap' }}>{row.medic}</Table.Td>
                    <Table.Td ta="right">{formatNumber(row.nrFacturi, 0)}</Table.Td>
                    <Table.Td>
                      <Money value={row.total} />
                    </Table.Td>
                    <Table.Td ta="right">{formatPct(row.procent)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </SimpleGrid>
      )}
    </ReportSection>
  );
}

function CategoriiSection({ rows }: { rows: PeCategorie[] }) {
  const data = rows.map((row) => ({ ...row, eticheta: categorieLabel(row.categorie) }));
  return (
    <ReportSection
      title="Pe categorii"
      actions={
        <ExportCsvButton filename="incasari_categorii" columns={incasariCategoriiCsv} rows={rows} />
      }
    >
      {rows.length === 0 ? (
        <EmptyState text="Nu există date pentru perioada aleasă." />
      ) : (
        <SimpleGrid cols={{ base: 1, lg: 2 }}>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={data}
                dataKey="total"
                nameKey="eticheta"
                innerRadius="55%"
                outerRadius="85%"
                paddingAngle={1}
              >
                {data.map((row, index) => (
                  <Cell key={row.categorie} fill={chartColor(index)} />
                ))}
              </Pie>
              <Tooltip {...chartTooltip} formatter={moneyTooltip} />
              <Legend {...chartLegend} />
            </PieChart>
          </ResponsiveContainer>
          <Table.ScrollContainer minWidth={360}>
            <Table>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Categorie</Table.Th>
                  <Table.Th ta="right">Total</Table.Th>
                  <Table.Th ta="right">Procent</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {data.map((row) => (
                  <Table.Tr key={row.categorie}>
                    <Table.Td>{row.eticheta}</Table.Td>
                    <Table.Td>
                      <Money value={row.total} />
                    </Table.Td>
                    <Table.Td ta="right">{formatPct(row.procent)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </SimpleGrid>
      )}
    </ReportSection>
  );
}

function MetodeTable({ rows }: { rows: IncasariDto['peMetode'] }) {
  return (
    <Card>
      <Title order={3} size="h4" mb="md">
        Pe metode de plată
      </Title>
      {rows.length === 0 ? (
        <EmptyState text="Nu există date pentru perioada aleasă." />
      ) : (
        <Table.ScrollContainer minWidth={360}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Metodă</Table.Th>
                <Table.Th ta="right">Facturi</Table.Th>
                <Table.Th ta="right">Total</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((row) => (
                <Table.Tr key={row.metodaPlata}>
                  <Table.Td>{METODA_PLATA_LABELS[row.metodaPlata]}</Table.Td>
                  <Table.Td ta="right">{formatNumber(row.nrFacturi, 0)}</Table.Td>
                  <Table.Td>
                    <Money value={row.total} />
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
    </Card>
  );
}

export function Component() {
  const [search, update] = useReportSearch();
  const period = readPeriod(search);
  const query = useIncasari(period);
  const data = query.data;
  const luni = data?.peLuni.map((row) => ({ ...row, eticheta: formatMonth(row.luna) })) ?? [];
  return (
    <Stack>
      <PageHeader
        title="Încasări"
        description="Cât a încasat clinica, de la ce medici și din ce servicii."
      />
      <Card>
        <ReportPeriodFilter
          value={period}
          applied={data?.perioada}
          presets={incasariPresets()}
          onChange={({ de, pana }) => update({ de: de ?? null, pana: pana ?? null })}
        />
      </Card>
      {query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !data ? (
        <ReportSkeleton kpis={3} />
      ) : (
        <>
          <SimpleGrid cols={{ base: 1, sm: 3 }}>
            <KpiCard
              title="Total încasat"
              value={formatMoney(data.sumar.totalIncasat)}
              subtext={`Perioada anterioară: ${formatMoney(data.sumar.totalPerioadaAnterioara)}`}
              variation={periodVariation(data.sumar.variatiePct)}
              icon={<IconCash size={20} />}
            />
            <KpiCard
              title="Facturi plătite"
              value={formatNumber(data.sumar.nrFacturi, 0)}
              icon={<IconFileInvoice size={20} />}
            />
            <KpiCard
              title="Valoarea medie a unei facturi"
              value={formatMoney(data.sumar.valoareMedie)}
              icon={<IconReceipt size={20} />}
            />
          </SimpleGrid>
          <ChartCard
            title="Încasări pe luni"
            filters={
              <ExportCsvButton filename="incasari_luni" columns={incasariLuniCsv} rows={luni} />
            }
            empty={luni.every((row) => row.total === 0)}
          >
            <BarChart data={luni}>
              <CartesianGrid {...chartGrid} />
              <XAxis dataKey="eticheta" {...chartAxis} />
              <YAxis width={80} tickFormatter={numberTick} {...chartAxis} />
              <Tooltip {...chartTooltip} formatter={moneyTooltip} />
              <Bar dataKey="total" name="Încasări" fill={chartColor(0)} />
            </BarChart>
          </ChartCard>
          <MediciSection rows={data.peMedici} />
          <CategoriiSection rows={data.peCategorii} />
          <MetodeTable rows={data.peMetode} />
          <Group justify="end">
            <Text size="sm" c="dimmed">
              Doar facturile plătite, după data plății, în ora României.
            </Text>
          </Group>
        </>
      )}
    </Stack>
  );
}
