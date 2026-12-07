import { Card, List, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { SpeciiRaportDto } from '@vetcare/shared';
import {
  compactClass,
  ChartCard,
  EmptyState,
  ErrorState,
  ExportCsvButton,
  Money,
  PageHeader,
} from '../../components';
import type { CsvColumn } from '../../utils/csv';
import { formatCount, formatMoney, formatNumber } from '../../utils/format';
import { useSpeciiRaport } from './api';
import { chartColor, readPeriod, speciiPresets, useReportSearch } from './common';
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

type Specie = SpeciiRaportDto['specii'][number];

export const speciiCsvColumns: CsvColumn<Specie>[] = [
  { header: 'Specie', value: (row) => row.specie },
  { header: 'Pacienți activi', value: (row) => row.pacientiActivi },
  { header: 'Consultații', value: (row) => row.consultatii },
  { header: 'Pacienți consultați', value: (row) => row.pacientiConsultati },
  { header: 'Venit (lei)', value: (row) => row.venit },
  { header: 'Venit mediu pe consultație (lei)', value: (row) => row.venitMediuConsultatie },
];

/** Top servicii grupate pe specie, doar pentru speciile cu consultații, în ordinea din tabel. */
export function topServiciiPeSpecii(data: Pick<SpeciiRaportDto, 'specii' | 'topServicii'>) {
  return data.specii
    .filter((specie) => specie.consultatii > 0)
    .map((specie) => ({
      ...specie,
      servicii: data.topServicii.filter((item) => item.specieId === specie.specieId),
    }));
}

function SpeciiTable({ rows }: { rows: Specie[] }) {
  return (
    <Table.ScrollContainer minWidth={760}>
      <Table highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Specie</Table.Th>
            <Table.Th ta="right">Pacienți activi</Table.Th>
            <Table.Th ta="right">Consultații</Table.Th>
            <Table.Th ta="right" className={compactClass('md')}>
              Pacienți consultați
            </Table.Th>
            <Table.Th ta="right">Venit</Table.Th>
            <Table.Th ta="right" className={compactClass('md')}>
              Venit mediu pe consultație
            </Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((row) => (
            <Table.Tr key={row.specieId}>
              <Table.Td>{row.specie}</Table.Td>
              <Table.Td ta="right">{formatNumber(row.pacientiActivi, 0)}</Table.Td>
              <Table.Td ta="right">{formatNumber(row.consultatii, 0)}</Table.Td>
              <Table.Td ta="right" className={compactClass('md')}>
                {formatNumber(row.pacientiConsultati, 0)}
              </Table.Td>
              <Table.Td>
                <Money value={row.venit} />
              </Table.Td>
              <Table.Td ta="right" className={compactClass('md')}>
                {row.venitMediuConsultatie === null ? '—' : formatMoney(row.venitMediuConsultatie)}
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
  const period = readPeriod(search);
  const query = useSpeciiRaport(period);
  const data = query.data;
  const consultate = data?.specii.filter((specie) => specie.consultatii > 0) ?? [];
  const venit = data?.specii.filter((specie) => specie.venit > 0) ?? [];
  return (
    <Stack>
      <PageHeader
        title="Statistici pe specii"
        description="Ce specii tratăm, cât de des, ce servicii cer și cât aduc."
      />
      <Card>
        <ReportPeriodFilter
          value={period}
          applied={data?.perioada}
          presets={speciiPresets()}
          onChange={({ de, pana }) => update({ de: de ?? null, pana: pana ?? null })}
        />
      </Card>
      {query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !data ? (
        <ReportSkeleton kpis={2} />
      ) : (
        <>
          <Text size="sm" c="dimmed">
            {formatCount(data.totalConsultatii, 'consultație', 'consultații')} în perioadă.
          </Text>
          <SimpleGrid cols={{ base: 1, lg: 2 }}>
            <ChartCard title="Consultații pe specii" empty={consultate.length === 0}>
              <BarChart data={consultate}>
                <CartesianGrid {...chartGrid} />
                <XAxis
                  dataKey="specie"
                  {...chartAxis}
                  interval={0}
                  height={44}
                  tick={{ ...chartAxis.tick, width: 72 }}
                />
                <YAxis allowDecimals={false} width={48} tickFormatter={numberTick} {...chartAxis} />
                <Tooltip {...chartTooltip} />
                <Legend {...chartLegend} />
                <Bar dataKey="consultatii" name="Consultații" fill={chartColor(0)} />
                <Bar dataKey="pacientiConsultati" name="Pacienți consultați" fill={chartColor(1)} />
              </BarChart>
            </ChartCard>
            <ChartCard title="Venit pe specii" empty={venit.length === 0}>
              <PieChart>
                <Pie
                  data={venit}
                  dataKey="venit"
                  nameKey="specie"
                  innerRadius="55%"
                  outerRadius="85%"
                  paddingAngle={1}
                >
                  {venit.map((row, index) => (
                    <Cell key={row.specieId} fill={chartColor(index)} />
                  ))}
                </Pie>
                <Tooltip {...chartTooltip} formatter={(value) => formatMoney(Number(value))} />
                <Legend {...chartLegend} />
              </PieChart>
            </ChartCard>
          </SimpleGrid>
          <ReportSection
            title="Pe specii"
            actions={
              <ExportCsvButton
                filename="statistici_specii"
                columns={speciiCsvColumns}
                rows={data.specii}
              />
            }
          >
            {data.specii.length === 0 ? (
              <EmptyState text="Nu există specii." />
            ) : (
              <SpeciiTable rows={data.specii} />
            )}
          </ReportSection>
          <Title order={3} size="h4">
            Cele mai frecvente servicii
          </Title>
          {consultate.length === 0 ? (
            <Card>
              <EmptyState text="Nu există consultații în perioada aleasă." />
            </Card>
          ) : (
            <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
              {topServiciiPeSpecii(data).map((specie) => (
                <Card key={specie.specieId}>
                  <Text fw={600} mb="xs">
                    {specie.specie}
                  </Text>
                  {specie.servicii.length === 0 ? (
                    <Text size="sm" c="dimmed">
                      Fără servicii înregistrate.
                    </Text>
                  ) : (
                    <List type="ordered" size="sm" spacing={4}>
                      {specie.servicii.map((item) => (
                        <List.Item key={item.serviciu}>
                          {item.serviciu}{' '}
                          <Text span c="dimmed" size="sm">
                            ({item.nr})
                          </Text>
                        </List.Item>
                      ))}
                    </List>
                  )}
                </Card>
              ))}
            </SimpleGrid>
          )}
        </>
      )}
    </Stack>
  );
}
