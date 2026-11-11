import { useState, type ReactNode } from 'react';
import {
  Anchor,
  Badge,
  Button,
  Card,
  Group,
  List,
  SimpleGrid,
  Skeleton,
  Stack,
  Table,
  Tabs,
  Text,
  Timeline,
  Tooltip as MantineTooltip,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconCalendarEvent,
  IconFileTypePdf,
  IconFirstAidKit,
  IconScale,
  IconStethoscope,
  IconVaccine,
} from '@tabler/icons-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { SEX_LABELS, type FisaPacientDto, type ProgramareDto } from '@vetcare/shared';
import { useAuth } from '../../auth/useAuth';
import {
  confirmAction,
  EmptyState,
  ErrorState,
  KpiCard,
  PageHeader,
  StatusBadge,
} from '../../components';
import { clinicDate, clinicNow, dayjs } from '../../utils/dates';
import { notifyError } from '../../utils/errors';
import {
  formatAge,
  formatCount,
  formatDate,
  formatDateTime,
  formatMedic,
  formatNumber,
  formatPhone,
  formatQuantity,
  formatRelativeDays,
} from '../../utils/format';
import { canCreateConsultatie } from '../consultatii/common';
import { UrgentaModal } from '../consultatii/UrgentaModal';
import { useSaveProgramare } from '../programari/api';
import { canManagePatients, ownerName, positiveId } from '../proprietari/common';
import { downloadFisaPdf, useFisaPacient } from '../rapoarte/api';
import { chartAxis, chartGrid, chartTooltip } from '../rapoarte/ReportParts';
import { rapelStatus } from '../vaccinari/common';
import { VaccinareExternaFormModal } from '../vaccinari/VaccinareForm';
import {
  AnimalLifecycleButtons,
  DeleteConflictAlert,
  NewAppointmentButton,
  useAnimalLifecycle,
} from './AnimalActions';
import { AnimalForm } from './AnimalForm';

type Consultatie = FisaPacientDto['consultatii'][number];
type Animal = FisaPacientDto['animal'];

export const INACTIVE_PATIENT = 'Animalul sau proprietarul este inactiv.';
export const FISA_TABS = ['istoric', 'vaccinari', 'greutate', 'programari'] as const;
type FisaTab = (typeof FISA_TABS)[number];
export const readFisaTab = (value: string | null): FisaTab =>
  FISA_TABS.find((tab) => tab === value) ?? 'istoric';

/** Culoarea KPI-ului „Următorul rapel”: restant roșu, în 30 de zile portocaliu, altfel verde. */
export const nextRapelColor = (dataRapel: string) =>
  (({ restant: 'red', curand: 'orange', valabil: 'teal', fara: 'gray' }) as const)[
    rapelStatus(dataRapel)
  ];
/** Zilele trecute de la o dată (ISO sau `YYYY-MM-DD`), în ziua clinicii. */
export function daysSince(value: string, today = clinicNow().format('YYYY-MM-DD')) {
  return dayjs(today).diff(dayjs(clinicDate(value).format('YYYY-MM-DD')), 'day');
}
export function prescriptionText(item: Consultatie['prescriptii'][number]) {
  const parts = [formatQuantity(item.cantitate, item.unitate), item.doza];
  if (item.durataZile) parts.push(formatCount(item.durataZile, 'zi', 'zile'));
  return `${item.medicament} — ${parts.join(', ')}${item.instructiuni ? ` (${item.instructiuni})` : ''}`;
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Text>
      <Text span fw={700}>
        {label}:{' '}
      </Text>
      {children}
    </Text>
  );
}

export function PatientHeader({
  animal,
  proprietar,
  footer,
}: {
  animal: Animal;
  proprietar: FisaPacientDto['proprietar'];
  footer?: ReactNode;
}) {
  return (
    <Card>
      {(!animal.activ || !proprietar.activ) && (
        <Group gap="xs" mb="sm">
          {!animal.activ && <StatusBadge kind="activ" value={false} />}
          {!proprietar.activ && (
            <Badge color="gray" variant="outline">
              Proprietar inactiv
            </Badge>
          )}
        </Group>
      )}
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="sm">
        <Detail label="Specie">{animal.specie}</Detail>
        <Detail label="Rasă">{animal.rasa || '—'}</Detail>
        <Detail label="Sex">{SEX_LABELS[animal.sex]}</Detail>
        <Detail label="Vârstă">
          {animal.dataNasterii
            ? `${formatAge(animal.dataNasterii)} (${formatDate(animal.dataNasterii)})`
            : 'Necunoscută'}
        </Detail>
        <Detail label="Culoare">{animal.culoare || '—'}</Detail>
        <Detail label="Microcip">{animal.microcip || '—'}</Detail>
        <Detail label="Sterilizat">{animal.sterilizat ? 'Da' : 'Nu'}</Detail>
        <Detail label="Proprietar">
          <Anchor component={Link} to={`/proprietari/${proprietar.id}`}>
            {ownerName(proprietar)}
          </Anchor>
        </Detail>
        <Detail label="Telefon">
          <Anchor href={`tel:${proprietar.telefon}`}>{formatPhone(proprietar.telefon)}</Anchor>
        </Detail>
      </SimpleGrid>
      {animal.observatii && (
        <Text mt="md" style={{ whiteSpace: 'pre-wrap' }}>
          <Text span fw={700}>
            Observații:{' '}
          </Text>
          {animal.observatii}
        </Text>
      )}
      {footer}
    </Card>
  );
}

function FisaKpis({ sumar }: { sumar: FisaPacientDto['sumar'] }) {
  const rapel = sumar.urmatorulRapel;
  const lastVisit = sumar.ultimaConsultatie;
  return (
    <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }}>
      <KpiCard
        title="Consultații"
        value={sumar.nrConsultatii}
        icon={<IconStethoscope size={20} />}
      />
      <KpiCard
        title="Ultima vizită"
        value={lastVisit ? formatDate(lastVisit) : '—'}
        subtext={lastVisit ? formatRelativeDays(-daysSince(lastVisit)) : 'Nicio consultație'}
        icon={<IconCalendarEvent size={20} />}
      />
      <KpiCard
        title="Ultima greutate"
        value={sumar.ultimaGreutateKg === null ? '—' : `${formatNumber(sumar.ultimaGreutateKg)} kg`}
        icon={<IconScale size={20} />}
      />
      <KpiCard
        title="Următorul rapel"
        value={rapel ? formatDate(rapel.dataRapel) : '—'}
        subtext={rapel ? rapel.vaccin : 'Niciun rapel programat'}
        color={rapel ? nextRapelColor(rapel.dataRapel) : undefined}
        icon={<IconVaccine size={20} />}
      />
    </SimpleGrid>
  );
}

function ConsultationItem({ item }: { item: Consultatie }) {
  const vitals = [
    item.greutateKg === null ? null : `Greutate: ${formatNumber(item.greutateKg)} kg`,
    item.temperatura === null ? null : `Temperatură: ${formatNumber(item.temperatura, 1)} °C`,
  ].filter(Boolean);
  return (
    <Stack gap={4}>
      <Group gap="xs">
        <Text size="sm" c="dimmed">
          {formatDateTime(item.dataOra)} · {item.medic}
        </Text>
        {!item.inchisa && <StatusBadge kind="consultatie" value="deschisa" />}
      </Group>
      {vitals.length > 0 && <Text size="sm">{vitals.join(' · ')}</Text>}
      {item.servicii && (
        <Text size="sm">
          <Text span fw={600}>
            Servicii:{' '}
          </Text>
          {item.servicii}
        </Text>
      )}
      {item.prescriptii.length > 0 && (
        <div>
          <Text size="sm" fw={600}>
            Prescripții:
          </Text>
          <List size="sm" spacing={2}>
            {item.prescriptii.map((prescriptie, index) => (
              <List.Item key={index}>
                {prescriptionText(prescriptie)}{' '}
                <Badge size="sm" variant="light" color={prescriptie.eliberat ? 'teal' : 'gray'}>
                  {prescriptie.eliberat ? 'eliberat' : 'rețetă'}
                </Badge>
              </List.Item>
            ))}
          </List>
        </div>
      )}
      {item.recomandari && (
        <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>
          <Text span fw={600}>
            Recomandări:{' '}
          </Text>
          {item.recomandari}
        </Text>
      )}
      <Anchor component={Link} to={`/consultatii/${item.id}`} size="sm">
        Deschide consultația
      </Anchor>
    </Stack>
  );
}

function MedicalHistory({ items }: { items: Consultatie[] }) {
  if (items.length === 0) return <EmptyState text="Nu există consultații." />;
  return (
    <Timeline active={items.length - 1} bulletSize={24} lineWidth={2}>
      {items.map((item) => (
        <Timeline.Item
          key={item.id}
          bullet={<IconStethoscope size={14} />}
          title={item.diagnostic || 'Fără diagnostic'}
        >
          <ConsultationItem item={item} />
        </Timeline.Item>
      ))}
    </Timeline>
  );
}

function Vaccinations({
  items,
  action,
}: {
  items: FisaPacientDto['vaccinari'];
  action: ReactNode;
}) {
  return (
    <Stack>
      <Group justify="end">{action}</Group>
      {items.length === 0 ? (
        <EmptyState text="Nu există vaccinări." />
      ) : (
        <Table.ScrollContainer minWidth={720}>
          <Table highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Vaccin</Table.Th>
                <Table.Th>Data administrării</Table.Th>
                <Table.Th>Rapel</Table.Th>
                <Table.Th>Stare</Table.Th>
                <Table.Th>Serie lot</Table.Th>
                <Table.Th>Sursă</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {items.map((item) => (
                <Table.Tr key={item.id}>
                  <Table.Td>{item.vaccin}</Table.Td>
                  <Table.Td>{formatDate(item.dataAdministrarii)}</Table.Td>
                  <Table.Td>{item.dataRapel ? formatDate(item.dataRapel) : '—'}</Table.Td>
                  <Table.Td>
                    <StatusBadge kind="rapel" value={item.stareRapel} />
                  </Table.Td>
                  <Table.Td>{item.serieLot || '—'}</Table.Td>
                  <Table.Td>
                    {item.externa ? (
                      <Badge variant="outline" color="gray">
                        Externă
                      </Badge>
                    ) : (
                      'Clinică'
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
    </Stack>
  );
}

function WeightChart({ points }: { points: FisaPacientDto['evolutieGreutate'] }) {
  if (points.length < 2) return <EmptyState text="Nu există măsurători de greutate." />;
  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={points} margin={{ top: 12, right: 16, bottom: 4, left: 4 }}>
        <CartesianGrid {...chartGrid} />
        <XAxis
          dataKey="data"
          tickFormatter={(value: string) => clinicDate(value).format('DD.MM.YY')}
          {...chartAxis}
        />
        <YAxis
          width={72}
          domain={['auto', 'auto']}
          tickFormatter={(value: number) => `${formatNumber(value)} kg`}
          {...chartAxis}
        />
        <Tooltip
          {...chartTooltip}
          labelFormatter={(value) => formatDate(String(value))}
          formatter={(value) => [`${formatNumber(Number(value))} kg`, 'Greutate']}
        />
        <Line
          type="monotone"
          dataKey="greutateKg"
          name="Greutate"
          stroke="var(--mantine-color-teal-6)"
          strokeWidth={2}
          dot
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function UpcomingAppointments({
  items,
  canCancel,
}: {
  items: ProgramareDto[];
  canCancel: boolean;
}) {
  const mutation = useSaveProgramare();
  const cancel = (appointment: ProgramareDto) =>
    confirmAction({
      title: 'Anulează programarea',
      message: `Anulați programarea lui ${appointment.animal.nume}?`,
      confirmLabel: 'Confirmă',
      destructive: true,
      onConfirm: async () => {
        await mutation.mutateAsync({ id: appointment.id, action: 'anuleaza' });
        notifications.show({ color: 'teal', message: 'Programarea a fost anulată.' });
      },
    });
  if (items.length === 0) return <EmptyState text="Nu există programări viitoare." />;
  return (
    <Table.ScrollContainer minWidth={720}>
      <Table highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Data și ora</Table.Th>
            <Table.Th>Medic</Table.Th>
            <Table.Th>Durată</Table.Th>
            <Table.Th>Motiv</Table.Th>
            <Table.Th>Status</Table.Th>
            {canCancel && <Table.Th>Acțiuni</Table.Th>}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {items.map((item) => (
            <Table.Tr key={item.id}>
              <Table.Td>{formatDateTime(item.dataOra)}</Table.Td>
              <Table.Td>{formatMedic(item.medic)}</Table.Td>
              <Table.Td>{item.durataMin} min</Table.Td>
              <Table.Td>{item.motiv}</Table.Td>
              <Table.Td>
                <StatusBadge kind="programare" value={item.status} />
              </Table.Td>
              {canCancel && (
                <Table.Td>
                  <Button
                    size="xs"
                    variant="subtle"
                    color="red"
                    disabled={mutation.isPending || item.status !== 'programata'}
                    onClick={() => cancel(item)}
                  >
                    Anulează
                  </Button>
                </Table.Td>
              )}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

function InactiveTooltip({ inactive, children }: { inactive: boolean; children: ReactNode }) {
  return (
    <MantineTooltip label={INACTIVE_PATIENT} disabled={!inactive}>
      <span>{children}</span>
    </MantineTooltip>
  );
}

function PdfButton({ animal }: { animal: Animal }) {
  const [loading, setLoading] = useState(false);
  return (
    <Button
      variant="default"
      leftSection={<IconFileTypePdf size={16} />}
      loading={loading}
      onClick={() => {
        setLoading(true);
        downloadFisaPdf(animal.id, animal.nume)
          .catch(notifyError)
          .finally(() => setLoading(false));
      }}
    >
      Export PDF
    </Button>
  );
}

function FisaPacient({ fisa }: { fisa: FisaPacientDto }) {
  const { animal, proprietar, sumar } = fisa;
  const { utilizator } = useAuth();
  const manage = canManagePatients(utilizator?.rol);
  const emergency = canCreateConsultatie(utilizator?.rol);
  const inactive = !animal.activ || !proprietar.activ;
  const navigate = useNavigate();
  const lifecycle = useAnimalLifecycle(animal, () => void navigate('/animale'));
  const [search, setSearch] = useSearchParams();
  const tab = readFisaTab(search.get('tab'));
  const [modal, setModal] = useState<'editare' | 'urgenta' | 'vaccinare' | null>(null);
  return (
    <div style={{ overflowWrap: 'anywhere' }}>
      <PageHeader
        title={animal.nume}
        description="Fișa pacientului"
        breadcrumbs={[
          <Anchor component={Link} to="/animale" key="list">
            Animale
          </Anchor>,
          animal.nume,
        ]}
        actions={
          <Group gap="xs">
            {manage && (
              <Button
                variant="default"
                disabled={lifecycle.pending}
                onClick={() => setModal('editare')}
              >
                Editează
              </Button>
            )}
            {manage && (
              <NewAppointmentButton
                animal={animal}
                ownerActive={proprietar.activ}
                size="sm"
                variant="default"
              />
            )}
            {emergency && (
              <InactiveTooltip inactive={inactive}>
                <Button
                  color="red"
                  variant="light"
                  leftSection={<IconFirstAidKit size={16} />}
                  disabled={inactive}
                  onClick={() => setModal('urgenta')}
                >
                  Consultație de urgență
                </Button>
              </InactiveTooltip>
            )}
            <PdfButton animal={animal} />
          </Group>
        }
      />
      <Stack>
        <PatientHeader
          animal={animal}
          proprietar={proprietar}
          footer={
            manage && (
              <Stack gap="xs" mt="md">
                <Group gap="xs">
                  <AnimalLifecycleButtons animal={animal} lifecycle={lifecycle} />
                </Group>
                <DeleteConflictAlert message={lifecycle.deleteConflict} />
              </Stack>
            )
          }
        />
        <FisaKpis sumar={sumar} />
        <Card>
          <Tabs
            value={tab}
            onChange={(value) =>
              setSearch(
                (previous) => {
                  const next = new URLSearchParams(previous);
                  if (value && value !== 'istoric') next.set('tab', value);
                  else next.delete('tab');
                  return next;
                },
                { replace: true },
              )
            }
          >
            <Tabs.List mb="md">
              <Tabs.Tab value="istoric">Istoric medical ({fisa.consultatii.length})</Tabs.Tab>
              <Tabs.Tab value="vaccinari">Vaccinări ({fisa.vaccinari.length})</Tabs.Tab>
              <Tabs.Tab value="greutate">Greutate</Tabs.Tab>
              <Tabs.Tab value="programari">Programări ({fisa.programariViitoare.length})</Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value="istoric">
              <MedicalHistory items={fisa.consultatii} />
            </Tabs.Panel>
            <Tabs.Panel value="vaccinari">
              <Vaccinations
                items={fisa.vaccinari}
                action={
                  <InactiveTooltip inactive={inactive}>
                    <Button
                      variant="light"
                      disabled={inactive}
                      onClick={() => setModal('vaccinare')}
                    >
                      Adaugă vaccinare externă
                    </Button>
                  </InactiveTooltip>
                }
              />
            </Tabs.Panel>
            <Tabs.Panel value="greutate">
              <WeightChart points={fisa.evolutieGreutate} />
            </Tabs.Panel>
            <Tabs.Panel value="programari">
              <UpcomingAppointments items={fisa.programariViitoare} canCancel={manage} />
            </Tabs.Panel>
          </Tabs>
        </Card>
      </Stack>
      {modal === 'editare' && manage && (
        <AnimalForm animal={animal} onClose={() => setModal(null)} />
      )}
      {modal === 'urgenta' && emergency && (
        <UrgentaModal animal={animal} onClose={() => setModal(null)} />
      )}
      {modal === 'vaccinare' && (
        <VaccinareExternaFormModal animal={animal} onClose={() => setModal(null)} />
      )}
    </div>
  );
}

export function Component() {
  const id = positiveId(useParams().id);
  const query = useFisaPacient(id);
  if (id === null) return <EmptyState text="Identificator invalid." />;
  if (query.isPending)
    return (
      <Stack aria-busy="true">
        <Skeleton h={40} />
        <Skeleton h={180} />
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }}>
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} h={110} />
          ))}
        </SimpleGrid>
        <Skeleton h={320} />
      </Stack>
    );
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  return <FisaPacient fisa={query.data} />;
}
