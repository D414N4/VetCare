import { useState } from 'react';
import {
  ActionIcon,
  Anchor,
  Badge,
  Card,
  Group,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Switch,
  Table,
  Text,
  Tooltip as MantineTooltip,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconBellRinging,
  IconCalendarCheck,
  IconCalendarOff,
  IconCalendarPlus,
  IconClock,
} from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Cell, Tooltip, XAxis, YAxis } from 'recharts';
import { Link } from 'react-router';
import type { AnimalDto, RapelDto } from '@vetcare/shared';
import { useAuth } from '../../auth/useAuth';
import {
  ChartCard,
  compactClass,
  EmptyState,
  ErrorState,
  ExportCsvButton,
  KpiCard,
  MedicamentSelect,
  PageHeader,
  SpecieSelect,
} from '../../components';
import type { CsvColumn } from '../../utils/csv';
import { notifyError } from '../../utils/errors';
import { formatDate, formatPhone, formatRelativeDays } from '../../utils/format';
import { animalQuery } from '../animale/api';
import { canManageProgramari } from '../programari/calendar';
import { ProgramareFormModal } from '../programari/ProgramareFormModal';
import { useRapeluri, type RapeluriParams } from './api';
import {
  RAPEL_ORIZONTURI,
  rapelBuckets,
  rapelDateColor,
  readPositiveInt,
  useReportSearch,
} from './common';
import { chartAxis, chartGrid, chartTooltip, numberTick, ReportSkeleton } from './ReportParts';

export function readRapeluriParams(search: URLSearchParams): RapeluriParams {
  const specieId = readPositiveInt(search.get('specieId'));
  const medicamentId = readPositiveInt(search.get('medicamentId'));
  return {
    zile: readPositiveInt(search.get('zile'), 365) ?? 30,
    includeRestante: search.get('includeRestante') !== 'false',
    ...(specieId ? { specieId } : {}),
    ...(medicamentId ? { medicamentId } : {}),
  };
}

export const rapeluriCsvColumns: CsvColumn<RapelDto>[] = [
  { header: 'Data rapelului', value: (row) => row.dataRapel },
  { header: 'Zile rămase', value: (row) => row.zileRamase },
  { header: 'Animal', value: (row) => row.animalNume },
  { header: 'Specie', value: (row) => row.specie },
  { header: 'Vaccin', value: (row) => row.vaccin },
  { header: 'Ultima administrare', value: (row) => row.dataAdministrarii },
  { header: 'Proprietar', value: (row) => row.proprietar },
  { header: 'Telefon', value: (row) => formatPhone(row.telefon) },
  { header: 'Email', value: (row) => row.email },
  { header: 'Programat', value: (row) => row.areProgramare },
];

function RapeluriTable({
  rows,
  canBook,
  bookingId,
  onBook,
}: {
  rows: RapelDto[];
  canBook: boolean;
  bookingId: number | null;
  onBook: (row: RapelDto) => void;
}) {
  if (rows.length === 0) return <EmptyState text="Nu există rapeluri pentru filtrele alese." />;
  return (
    <Table.ScrollContainer minWidth={760}>
      <Table highlightOnHover verticalSpacing="xs">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Rapel</Table.Th>
            <Table.Th>Animal</Table.Th>
            <Table.Th className={compactClass('md')}>Vaccin</Table.Th>
            <Table.Th>Proprietar</Table.Th>
            <Table.Th className={compactClass('md')}>Programat</Table.Th>
            {canBook && (
              <Table.Th className="vetcare-sticky-actions" w={60}>
                <span className="vetcare-visually-hidden">Acțiuni</span>
              </Table.Th>
            )}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((row) => (
            <Table.Tr key={row.vaccinareId}>
              <Table.Td>
                <Badge color={rapelDateColor(row.zileRamase)} variant="light">
                  {formatDate(row.dataRapel)}
                </Badge>
                <Text size="xs" c="dimmed" mt={2}>
                  {formatRelativeDays(row.zileRamase)}
                </Text>
              </Table.Td>
              <Table.Td>
                <Anchor component={Link} to={`/animale/${row.animalId}`}>
                  {row.animalNume}
                </Anchor>
                <Text size="xs" c="dimmed">
                  {row.specie}
                </Text>
              </Table.Td>
              <Table.Td className={compactClass('md')}>
                <Text size="sm">{row.vaccin}</Text>
                <Text size="xs" c="dimmed">
                  Ultima administrare: {formatDate(row.dataAdministrarii)}
                </Text>
              </Table.Td>
              <Table.Td>
                <Anchor component={Link} to={`/proprietari/${row.proprietarId}`}>
                  {row.proprietar}
                </Anchor>
                <Text size="xs" style={{ whiteSpace: 'nowrap' }}>
                  <Anchor href={`tel:${row.telefon}`} inherit>
                    {formatPhone(row.telefon)}
                  </Anchor>
                </Text>
                {row.email && (
                  <MantineTooltip label={row.email}>
                    <Text size="xs" truncate="end" maw={150}>
                      <Anchor href={`mailto:${row.email}`} inherit>
                        {row.email}
                      </Anchor>
                    </Text>
                  </MantineTooltip>
                )}
              </Table.Td>
              <Table.Td className={compactClass('md')}>
                {row.areProgramare && (
                  <MantineTooltip label="Animalul are deja o programare viitoare.">
                    <IconCalendarCheck
                      size={20}
                      color="var(--mantine-color-teal-6)"
                      aria-label="Programat"
                    />
                  </MantineTooltip>
                )}
              </Table.Td>
              {canBook && (
                <Table.Td className="vetcare-sticky-actions">
                  <MantineTooltip label="Programează">
                    <ActionIcon
                      variant="light"
                      aria-label={`Programează ${row.animalNume}`}
                      loading={bookingId === row.vaccinareId}
                      disabled={bookingId !== null && bookingId !== row.vaccinareId}
                      onClick={() => onBook(row)}
                    >
                      <IconCalendarPlus size={18} />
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
  const canBook = canManageProgramari(utilizator?.rol);
  const [search, update] = useReportSearch();
  const params = readRapeluriParams(search);
  const query = useRapeluri(params);
  const client = useQueryClient();
  const [bookingId, setBookingId] = useState<number | null>(null);
  const [booking, setBooking] = useState<{ animal: AnimalDto; motiv: string } | null>(null);
  const data = query.data;
  const book = async (row: RapelDto) => {
    setBookingId(row.vaccinareId);
    try {
      const animal = await client.fetchQuery(animalQuery(row.animalId));
      setBooking({ animal, motiv: `Rapel ${row.vaccin}` });
    } catch (error) {
      notifyError(error);
    } finally {
      setBookingId(null);
    }
  };
  const buckets = data ? rapelBuckets(data.items, params.zile, params.includeRestante) : [];
  return (
    <Stack>
      <PageHeader
        title="Rapeluri scadente"
        description="Pe cine sunăm în următoarele zile pentru rapelul de vaccin."
        actions={
          <ExportCsvButton
            filename="rapeluri"
            columns={rapeluriCsvColumns}
            rows={data?.items ?? []}
          />
        }
      />
      <Card>
        <Group align="end" gap="md">
          <Stack gap={4}>
            <Text size="sm" fw={500}>
              Orizont (zile)
            </Text>
            <SegmentedControl
              aria-label="Orizont (zile)"
              value={String(params.zile)}
              onChange={(zile) => update({ zile })}
              data={RAPEL_ORIZONTURI.map(String)}
            />
          </Stack>
          <Switch
            label="Include restanțe (ultimele 90 de zile)"
            checked={params.includeRestante}
            onChange={(event) =>
              update({ includeRestante: event.currentTarget.checked ? null : 'false' })
            }
            pb={8}
          />
          <SpecieSelect
            value={params.specieId ?? null}
            onChange={(id) => update({ specieId: id ? String(id) : null })}
          />
          <MedicamentSelect
            label="Vaccin"
            esteVaccin
            value={params.medicamentId ?? null}
            onChange={(id) => update({ medicamentId: id ? String(id) : null })}
          />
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
              title="Total rapeluri"
              value={data.sumar.total}
              icon={<IconBellRinging size={20} />}
            />
            <KpiCard
              title="Restante"
              value={data.sumar.restante}
              color="red"
              icon={<IconAlertTriangle size={20} />}
            />
            <KpiCard
              title="În următoarele 7 zile"
              value={data.sumar.urmatoarele7Zile}
              color="orange"
              icon={<IconClock size={20} />}
            />
            <KpiCard
              title="Fără programare"
              value={data.sumar.faraProgramare}
              icon={<IconCalendarOff size={20} />}
            />
          </SimpleGrid>
          <ChartCard
            title="Rapeluri pe săptămâni"
            empty={buckets.every((bucket) => bucket.nr === 0)}
          >
            <BarChart data={buckets}>
              <CartesianGrid {...chartGrid} />
              <XAxis dataKey="eticheta" {...chartAxis} />
              <YAxis allowDecimals={false} width={40} tickFormatter={numberTick} {...chartAxis} />
              <Tooltip {...chartTooltip} />
              <Bar dataKey="nr" name="Rapeluri">
                {buckets.map((bucket) => (
                  <Cell
                    key={bucket.eticheta}
                    fill={
                      bucket.restante ? 'var(--mantine-color-red-6)' : 'var(--mantine-color-teal-6)'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ChartCard>
          <Card>
            <RapeluriTable
              rows={data.items}
              canBook={canBook}
              bookingId={bookingId}
              onBook={(row) => void book(row)}
            />
          </Card>
        </>
      )}
      {booking && (
        <ProgramareFormModal
          prefill={{ animal: booking.animal, ownerActive: true, motiv: booking.motiv }}
          onClose={() => setBooking(null)}
        />
      )}
    </Stack>
  );
}
