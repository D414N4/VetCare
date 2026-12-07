import { useState } from 'react';
import {
  Anchor,
  Button,
  Card,
  Group,
  SimpleGrid,
  Skeleton,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconCalendarEvent,
  IconCash,
  IconFileInvoice,
  IconReceipt,
  IconVaccine,
} from '@tabler/icons-react';
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts';
import { Link } from 'react-router';
import type { ConsultatieListItemDto, ProgramareDto } from '@vetcare/shared';
import { useAuth } from '../../auth/useAuth';
import {
  compactClass,
  ChartCard,
  EmptyState,
  ErrorState,
  KpiCard,
  PageHeader,
  StatusBadge,
} from '../../components';
import { clinicNow } from '../../utils/dates';
import {
  formatDateTime,
  formatLongDate,
  formatMedic,
  formatMoney,
  formatMonth,
  formatTime,
} from '../../utils/format';
import { UrgentaModal } from '../consultatii/UrgentaModal';
import { ProgramareDetailDrawer } from '../programari/ProgramareDetailDrawer';
import { ProgramareFormModal } from '../programari/ProgramareFormModal';
import { ProprietarForm } from '../proprietari/ProprietarForm';
import { ownerName } from '../proprietari/common';
import { useTabloDeBord } from './api';
import { dashboardAccess, dashboardLinks, greeting, monthVariation } from './common';

function TodayAppointments({
  rows,
  onOpen,
}: {
  rows: ProgramareDto[];
  onOpen: (id: number) => void;
}) {
  if (rows.length === 0) return <EmptyState text="Nu există programări azi." />;
  return (
    <Table.ScrollContainer minWidth={640}>
      <Table highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Ora</Table.Th>
            <Table.Th>Animal</Table.Th>
            <Table.Th className={compactClass('md')}>Proprietar</Table.Th>
            <Table.Th className={compactClass('md')}>Medic</Table.Th>
            <Table.Th>Motiv</Table.Th>
            <Table.Th>Status</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((row) => (
            <Table.Tr key={row.id} style={{ cursor: 'pointer' }} onClick={() => onOpen(row.id)}>
              <Table.Td>{formatTime(row.dataOra)}</Table.Td>
              <Table.Td>{row.animal.nume}</Table.Td>
              <Table.Td className={compactClass('md')}>{ownerName(row.proprietar)}</Table.Td>
              <Table.Td className={compactClass('md')}>{formatMedic(row.medic)}</Table.Td>
              <Table.Td>{row.motiv}</Table.Td>
              <Table.Td>
                <StatusBadge kind="programare" value={row.status} />
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

function OpenConsultations({ rows }: { rows: ConsultatieListItemDto[] }) {
  if (rows.length === 0) return <EmptyState text="Nu există consultații deschise." />;
  return (
    <Table.ScrollContainer minWidth={560}>
      <Table>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Data</Table.Th>
            <Table.Th>Animal</Table.Th>
            <Table.Th className={compactClass('md')}>Proprietar</Table.Th>
            <Table.Th className={compactClass('md')}>Medic</Table.Th>
            <Table.Th />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((row) => (
            <Table.Tr key={row.id}>
              <Table.Td>{formatDateTime(row.dataOra)}</Table.Td>
              <Table.Td>
                {row.animal.nume} ({row.animal.specie})
              </Table.Td>
              <Table.Td className={compactClass('md')}>{ownerName(row.proprietar)}</Table.Td>
              <Table.Td className={compactClass('md')}>{formatMedic(row.medic)}</Table.Td>
              <Table.Td>
                <Anchor component={Link} to={`/consultatii/${row.id}`}>
                  Deschide
                </Anchor>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

export function Component() {
  const { utilizator } = useAuth();
  const query = useTabloDeBord();
  const access = dashboardAccess(utilizator?.rol);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [booking, setBooking] = useState<{ appointment?: ProgramareDto } | null>(null);
  const [owner, setOwner] = useState(false);
  const [emergency, setEmergency] = useState(false);
  const now = clinicNow();
  const data = query.data;
  const i = data?.indicatori;
  const variation =
    i && i.incasariLunaCurenta !== null && i.incasariLunaAnterioara !== null
      ? monthVariation(i.incasariLunaCurenta, i.incasariLunaAnterioara)
      : null;

  return (
    <Stack>
      <PageHeader
        title={`${greeting(now.hour())}, ${utilizator?.numeComplet ?? ''}`}
        description={formatLongDate(now.format('YYYY-MM-DD'))}
        actions={
          <Group gap="xs">
            {access.bookingActions && (
              <>
                <Button onClick={() => setBooking({})}>Programare nouă</Button>
                <Button variant="default" onClick={() => setOwner(true)}>
                  Proprietar nou
                </Button>
              </>
            )}
            {access.emergency && (
              <Button variant="light" color="red" onClick={() => setEmergency(true)}>
                Consultație de urgență
              </Button>
            )}
          </Group>
        }
      />
      {query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !data || !i ? (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} h={110} />
          ))}
        </SimpleGrid>
      ) : (
        <>
          <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
            <KpiCard
              title={utilizator?.rol === 'medic' ? 'Programările mele azi' : 'Programări azi'}
              value={`${i.programariRamaseAzi} / ${i.programariAzi}`}
              subtext="rămase / total"
              icon={<IconCalendarEvent size={20} />}
            />
            <KpiCard
              title="Rapeluri în 7 zile"
              value={i.rapeluri7Zile}
              icon={<IconVaccine size={20} />}
              href={dashboardLinks.rapeluri}
            />
            {access.billing && (
              <>
                <KpiCard
                  title="Facturi neplătite"
                  value={i.facturiNeplatite}
                  subtext={formatMoney(i.totalNeplatit)}
                  icon={<IconFileInvoice size={20} />}
                  href={dashboardLinks.facturiNeplatite}
                />
                <KpiCard
                  title="Consultații de facturat"
                  value={i.consultatiiDeFacturat}
                  icon={<IconReceipt size={20} />}
                  href={dashboardLinks.deEmis}
                />
              </>
            )}
            <KpiCard
              title="Medicamente critice"
              value={i.medicamenteCritice}
              icon={<IconAlertTriangle size={20} />}
              href={dashboardLinks.stocCritic}
            />
            {access.revenue && i.incasariLunaCurenta !== null && (
              <KpiCard
                title="Încasări luna curentă"
                value={formatMoney(i.incasariLunaCurenta)}
                variation={variation ?? undefined}
                icon={<IconCash size={20} />}
              />
            )}
          </SimpleGrid>
          <Card>
            <Title order={2} size="h4" mb="md">
              Programările de azi
            </Title>
            <TodayAppointments rows={data.programariAzi} onOpen={setDetailId} />
          </Card>
          {access.openConsultations && (
            <Card>
              <Title order={2} size="h4" mb="md">
                {utilizator?.rol === 'medic'
                  ? 'Consultațiile mele deschise'
                  : 'Consultații deschise'}
              </Title>
              <OpenConsultations rows={data.consultatiiDeschise} />
              {i.consultatiiDeschise > data.consultatiiDeschise.length && (
                <Text size="sm" c="dimmed" mt="xs">
                  Se afișează {data.consultatiiDeschise.length} din {i.consultatiiDeschise}.{' '}
                  <Anchor component={Link} to="/consultatii?inchisa=false">
                    Vezi toate
                  </Anchor>
                </Text>
              )}
            </Card>
          )}
          {access.revenue && data.incasariUltimele6Luni && (
            <ChartCard
              title="Încasări în ultimele 6 luni"
              empty={data.incasariUltimele6Luni.every((row) => row.total === 0)}
            >
              <BarChart
                data={data.incasariUltimele6Luni.map((row) => ({
                  ...row,
                  eticheta: formatMonth(row.luna),
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="eticheta" />
                <YAxis width={80} />
                <Tooltip formatter={(value) => formatMoney(Number(value))} />
                <Bar dataKey="total" name="Încasări" fill="var(--mantine-color-teal-6)" />
              </BarChart>
            </ChartCard>
          )}
        </>
      )}
      {detailId !== null && (
        <ProgramareDetailDrawer
          id={detailId}
          onClose={() => setDetailId(null)}
          onChanged={() => void query.refetch()}
          onEdit={(appointment) => {
            setDetailId(null);
            setBooking({ appointment });
          }}
        />
      )}
      {booking && (
        <ProgramareFormModal
          {...booking}
          onClose={() => setBooking(null)}
          onSaved={() => void query.refetch()}
        />
      )}
      {owner && <ProprietarForm proprietar={null} onClose={() => setOwner(false)} />}
      {emergency && <UrgentaModal onClose={() => setEmergency(false)} />}
    </Stack>
  );
}
