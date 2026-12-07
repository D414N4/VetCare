import { useState } from 'react';
import {
  ActionIcon,
  Badge,
  Card,
  Group,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Tooltip as MantineTooltip,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconAlertOctagon,
  IconBox,
  IconPackageImport,
  IconTrendingDown,
} from '@tabler/icons-react';
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts';
import { STARE_STOC_LABELS, type StareStoc, type StocRaportDto } from '@vetcare/shared';
import { useAuth } from '../../auth/useAuth';
import {
  ChartCard,
  compactClass,
  EmptyState,
  ErrorState,
  ExportCsvButton,
  KpiCard,
  PageHeader,
  StatusBadge,
} from '../../components';
import type { CsvColumn } from '../../utils/csv';
import { formatCount, formatMoney, formatNumber, formatQuantity } from '../../utils/format';
import { catalogPermissions } from '../medici/catalog';
import { StockModal, type StockModalMedicament } from '../medicamente/StockModal';
import { useStocRaport, type StocParams } from './api';
import { chartColor, readPeriod, stocPresets, useReportSearch } from './common';
import {
  chartAxis,
  chartGrid,
  chartTooltip,
  numberTick,
  ReportPeriodFilter,
  ReportSection,
  ReportSkeleton,
} from './ReportParts';

type StocItem = StocRaportDto['items'][number];

const isStareStoc = (value: string | null): value is StareStoc =>
  value === 'critic' || value === 'atentie' || value === 'ok';

export function readStocParams(search: URLSearchParams): StocParams {
  const stareStoc = search.get('stareStoc');
  const esteVaccin = search.get('esteVaccin');
  return {
    ...readPeriod(search),
    ...(isStareStoc(stareStoc) ? { stareStoc } : {}),
    ...(esteVaccin === 'true' || esteVaccin === 'false'
      ? { esteVaccin: esteVaccin === 'true' }
      : {}),
  };
}

/** „∞” când nu s-a consumat nimic în perioadă. */
export const formatAcoperire = (zile: number | null) =>
  zile === null ? '∞' : formatCount(zile, 'zi', 'zile');

export const necesarComanda = (items: StocItem[]) =>
  items.filter((item) => item.stareStoc !== 'ok');

export const necesarCsvColumns: CsvColumn<StocItem>[] = [
  { header: 'Denumire', value: (row) => row.denumire },
  { header: 'Unitate', value: (row) => row.unitateMasura },
  { header: 'Stoc curent', value: (row) => row.stocCurent },
  { header: 'Stoc minim', value: (row) => row.stocMinim },
  { header: 'Necesar comandă', value: (row) => row.necesarComanda },
];
export const stocCsvColumns: CsvColumn<StocItem>[] = [
  { header: 'Denumire', value: (row) => row.denumire },
  { header: 'Formă', value: (row) => row.forma },
  { header: 'Vaccin', value: (row) => row.esteVaccin },
  { header: 'Unitate', value: (row) => row.unitateMasura },
  { header: 'Preț unitar (lei)', value: (row) => row.pretUnitar },
  { header: 'Stoc curent', value: (row) => row.stocCurent },
  { header: 'Stoc minim', value: (row) => row.stocMinim },
  { header: 'Stare', value: (row) => STARE_STOC_LABELS[row.stareStoc] },
  { header: 'Consum în perioadă', value: (row) => row.consumPerioada },
  { header: 'Consum mediu pe zi', value: (row) => row.consumMediuZi },
  { header: 'Zile de acoperire', value: (row) => row.zileAcoperire ?? '∞' },
  { header: 'Valoare stoc (lei)', value: (row) => row.valoareStoc },
  { header: 'Valoare consum (lei)', value: (row) => row.valoareConsum },
  { header: 'Necesar comandă', value: (row) => row.necesarComanda },
];

/** Primele 10 după valoarea consumului; cele fără consum nu apar. */
export const topConsum = (items: StocItem[]) =>
  [...items]
    .filter((item) => item.valoareConsum > 0)
    .sort((a, b) => b.valoareConsum - a.valoareConsum || a.denumire.localeCompare(b.denumire))
    .slice(0, 10);

const CRITICAL_ROW_TINT = 'var(--mantine-color-red-light)';

function StocTable({
  rows,
  canEnter,
  onEnter,
}: {
  rows: StocItem[];
  canEnter: boolean;
  onEnter: (row: StocItem) => void;
}) {
  if (rows.length === 0) return <EmptyState text="Nu există medicamente pentru filtrele alese." />;
  return (
    <Table.ScrollContainer minWidth={900}>
      <Table highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Denumire</Table.Th>
            <Table.Th ta="right">Stoc curent</Table.Th>
            <Table.Th ta="right" className={compactClass('lg')}>
              Stoc minim
            </Table.Th>
            <Table.Th>Stare</Table.Th>
            <Table.Th ta="right" className={compactClass('md')}>
              Consum în perioadă
            </Table.Th>
            <Table.Th ta="right" className={compactClass('lg')}>
              Consum mediu pe zi
            </Table.Th>
            <Table.Th ta="right" className={compactClass('md')}>
              Zile de acoperire
            </Table.Th>
            <Table.Th ta="right">Necesar comandă</Table.Th>
            {canEnter && (
              <Table.Th className="vetcare-sticky-actions" w={60}>
                <span className="vetcare-visually-hidden">Acțiuni</span>
              </Table.Th>
            )}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((row) => (
            <Table.Tr
              key={row.medicamentId}
              bg={row.stareStoc === 'critic' ? CRITICAL_ROW_TINT : undefined}
              style={
                row.stareStoc === 'critic' ? { '--vetcare-row-tint': CRITICAL_ROW_TINT } : undefined
              }
            >
              <Table.Td>
                {row.denumire}{' '}
                {row.esteVaccin && (
                  <Badge variant="light" size="sm">
                    Vaccin
                  </Badge>
                )}
              </Table.Td>
              <Table.Td ta="right">{formatQuantity(row.stocCurent, row.unitateMasura)}</Table.Td>
              <Table.Td ta="right" className={compactClass('lg')}>
                {formatQuantity(row.stocMinim, row.unitateMasura)}
              </Table.Td>
              <Table.Td>
                <StatusBadge kind="stoc" value={row.stareStoc} />
              </Table.Td>
              <Table.Td ta="right" className={compactClass('md')}>
                {formatNumber(row.consumPerioada)}
              </Table.Td>
              <Table.Td ta="right" className={compactClass('lg')}>
                {formatNumber(row.consumMediuZi)}
              </Table.Td>
              <Table.Td ta="right" className={compactClass('md')}>
                {formatAcoperire(row.zileAcoperire)}
              </Table.Td>
              <Table.Td ta="right">
                {row.necesarComanda ? formatNumber(row.necesarComanda) : '—'}
              </Table.Td>
              {canEnter && (
                <Table.Td className="vetcare-sticky-actions">
                  <MantineTooltip label="Intrare în stoc">
                    <ActionIcon
                      variant="light"
                      aria-label={`Intrare în stoc: ${row.denumire}`}
                      onClick={() => onEnter(row)}
                    >
                      <IconPackageImport size={18} />
                    </ActionIcon>
                  </MantineTooltip>
                </Table.Td>
              )}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

export function Component() {
  const { utilizator } = useAuth();
  const canEnter = catalogPermissions(utilizator?.rol).stockEntry;
  const [search, update] = useReportSearch();
  const params = readStocParams(search);
  const query = useStocRaport(params);
  const [entry, setEntry] = useState<StockModalMedicament | null>(null);
  const data = query.data;
  const top = data ? topConsum(data.items) : [];
  const tip = params.esteVaccin === undefined ? '' : String(params.esteVaccin);
  return (
    <Stack>
      <PageHeader
        title="Stoc și consum"
        description="Ce medicamente trebuie comandate și cât se consumă."
        actions={
          <Group gap="xs">
            <ExportCsvButton
              filename="necesar_comanda"
              label="Export necesar comandă"
              columns={necesarCsvColumns}
              rows={data ? necesarComanda(data.items) : []}
            />
            <ExportCsvButton
              filename="stoc_consum"
              label="Export tot"
              columns={stocCsvColumns}
              rows={data?.items ?? []}
            />
          </Group>
        }
      />
      <Card>
        <Group align="end" gap="md">
          <ReportPeriodFilter
            label="Perioada de consum"
            value={readPeriod(search)}
            applied={data?.perioada}
            presets={stocPresets()}
            onChange={({ de, pana }) => update({ de: de ?? null, pana: pana ?? null })}
          />
          <Select
            label="Stare stoc"
            placeholder="Toate"
            clearable
            value={params.stareStoc ?? null}
            data={Object.entries(STARE_STOC_LABELS).map(([value, label]) => ({ value, label }))}
            onChange={(value) => update({ stareStoc: value })}
          />
          <Stack gap={4}>
            <Text size="sm" fw={500}>
              Tip
            </Text>
            <SegmentedControl
              aria-label="Tip"
              value={tip}
              data={[
                { value: '', label: 'Toate' },
                { value: 'false', label: 'Medicamente' },
                { value: 'true', label: 'Vaccinuri' },
              ]}
              onChange={(value) => update({ esteVaccin: value || null })}
            />
          </Stack>
        </Group>
      </Card>
      {query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !data ? (
        <ReportSkeleton />
      ) : (
        <>
          <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }}>
            <KpiCard
              title="Medicamente critice"
              value={data.sumar.critic}
              color="red"
              icon={<IconAlertOctagon size={20} />}
            />
            <KpiCard
              title="Medicamente în atenție"
              value={data.sumar.atentie}
              color="orange"
              icon={<IconAlertTriangle size={20} />}
            />
            <KpiCard
              title="Valoarea stocului"
              value={formatMoney(data.sumar.valoareStoc)}
              icon={<IconBox size={20} />}
            />
            <KpiCard
              title="Valoarea consumului în perioadă"
              value={formatMoney(data.sumar.valoareConsum)}
              icon={<IconTrendingDown size={20} />}
            />
          </SimpleGrid>
          <ChartCard title="Top 10 după valoarea consumului" empty={top.length === 0}>
            <BarChart data={top} layout="vertical" margin={{ left: 8, right: 16 }}>
              <CartesianGrid {...chartGrid} />
              <XAxis type="number" tickFormatter={numberTick} {...chartAxis} />
              <YAxis type="category" dataKey="denumire" width={150} {...chartAxis} />
              <Tooltip {...chartTooltip} formatter={(value) => formatMoney(Number(value))} />
              <Bar dataKey="valoareConsum" name="Valoarea consumului" fill={chartColor(0)} />
            </BarChart>
          </ChartCard>
          <ReportSection title="Medicamente">
            <StocTable
              rows={data.items}
              canEnter={canEnter}
              onEnter={(row) =>
                setEntry({
                  id: row.medicamentId,
                  denumire: row.denumire,
                  stocCurent: row.stocCurent,
                  unitateMasura: row.unitateMasura,
                })
              }
            />
          </ReportSection>
        </>
      )}
      {entry && <StockModal medicament={entry} mode="intrare" onClose={() => setEntry(null)} />}
    </Stack>
  );
}
