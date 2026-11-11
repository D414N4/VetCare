import { useRef } from 'react';
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Divider,
  Grid,
  Group,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import type {
  ConsultatieDto,
  ConsultatieListItemDto,
  Paginated,
  ProgramareDto,
  VaccinareDto,
} from '@vetcare/shared';
import { api } from '../../api/client';
import { useAuth } from '../../auth/useAuth';
import {
  confirmAction,
  DateText,
  EmptyState,
  ErrorState,
  PageHeader,
  StatusBadge,
} from '../../components';
import { clinicNow } from '../../utils/dates';
import {
  formatAge,
  formatDateTime,
  formatMoney,
  formatMedic,
  formatPhone,
  formatTime,
} from '../../utils/format';
import { ownerName, positiveId } from '../proprietari/common';
import { consultatieQuery, useConsultatieMutation } from './api';
import { ClinicalExam, type ClinicalExamHandle } from './ClinicalExam';
import { ClinicalLines } from './ClinicalLines';
import { activeVaccinations, canReopen, canSeeAppointment, readonlyReason } from './common';
import { canIssue } from '../facturi/common';
import { useIssueInvoice } from '../facturi/FacturaActions';

function ConsultationHeader({
  dto,
  appointment,
}: {
  dto: ConsultatieDto;
  appointment?: ProgramareDto;
}) {
  const { animal } = dto;
  return (
    <Card withBorder>
      <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="sm">
        <Stack gap={2}>
          <Text fw={700}>Pacient</Text>
          <Text>
            {animal.nume} — {animal.specie}
            {animal.rasa ? `, ${animal.rasa}` : ''}
          </Text>
          <Text size="sm">
            {animal.sex === 'M' ? 'Mascul' : 'Femelă'} ·{' '}
            {animal.dataNasterii ? formatAge(animal.dataNasterii) : 'Vârstă necunoscută'}
          </Text>
          <Text size="sm">Microcip: {animal.microcip || '—'}</Text>
          <Anchor component={Link} to={`/animale/${animal.id}`} size="sm">
            Fișa pacientului
          </Anchor>
        </Stack>
        <Stack gap={2}>
          <Text fw={700}>Proprietar</Text>
          <Anchor component={Link} to={`/proprietari/${animal.proprietarId}`}>
            {ownerName(animal.proprietar)}
          </Anchor>
          <Anchor href={`tel:${animal.proprietar.telefon}`} size="sm">
            {formatPhone(animal.proprietar.telefon)}
          </Anchor>
        </Stack>
        <Stack gap={2}>
          <Text fw={700}>Medic</Text>
          <Text>{formatMedic(dto.medic)}</Text>
        </Stack>
        <Stack gap={2}>
          <Text fw={700}>Programare</Text>
          {dto.programareId === null ? (
            <Text c="dimmed">Fără programare (urgență)</Text>
          ) : appointment ? (
            <Text size="sm">
              {formatTime(appointment.dataOra)} — {appointment.motiv}
            </Text>
          ) : (
            <Text size="sm">Programare #{dto.programareId}</Text>
          )}
        </Stack>
      </SimpleGrid>
      {animal.observatii && (
        <Alert color="yellow" mt="md" title="Observații pacient" style={{ whiteSpace: 'pre-wrap' }}>
          {animal.observatii}
        </Alert>
      )}
    </Card>
  );
}

function RecentHistory({ dto }: { dto: ConsultatieDto }) {
  const query = useQuery({
    queryKey: ['consultatii', 'list', { animalId: dto.animal.id, pageSize: 4, istoric: true }],
    queryFn: async () =>
      (
        await api.get<Paginated<ConsultatieListItemDto>>('/consultatii', {
          params: { animalId: dto.animal.id, pageSize: 4, sort: 'dataOra', order: 'desc' },
        })
      ).data,
  });
  const items = (query.data?.items ?? []).filter((item) => item.id !== dto.id).slice(0, 3);
  return (
    <Card withBorder>
      <Title order={4} mb="xs">
        Istoric recent
      </Title>
      {query.isPending ? (
        <Skeleton h={80} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <Text c="dimmed" size="sm">
          Nu există alte consultații.
        </Text>
      ) : (
        <Stack gap="xs">
          {items.map((item) => (
            <div key={item.id}>
              <Anchor component={Link} to={`/consultatii/${item.id}`} size="sm">
                {formatDateTime(item.dataOra)}
              </Anchor>
              <Text size="xs" c="dimmed">
                {formatMedic(item.medic)}
              </Text>
              <Text size="sm" lineClamp={2}>
                {item.diagnostic ?? '—'}
              </Text>
            </div>
          ))}
        </Stack>
      )}
    </Card>
  );
}

function ActiveVaccinations({ animalId }: { animalId: number }) {
  const query = useQuery({
    queryKey: ['vaccinari', 'list', { animalId, pageSize: 100, active: true }],
    queryFn: async () =>
      (
        await api.get<Paginated<VaccinareDto>>('/vaccinari', {
          params: { animalId, pageSize: 100, sort: 'dataAdministrarii', order: 'desc' },
        })
      ).data,
  });
  const items = activeVaccinations(query.data?.items ?? [], clinicNow().format('YYYY-MM-DD'));
  return (
    <Card withBorder>
      <Title order={4} mb="xs">
        Vaccinări active
      </Title>
      {query.isPending ? (
        <Skeleton h={60} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <Text c="dimmed" size="sm">
          Nu există vaccinări cu rapel viitor.
        </Text>
      ) : (
        <Stack gap="xs">
          {items.map((item) => (
            <Group key={item.id} justify="space-between" wrap="nowrap">
              <Text size="sm">{item.vaccin}</Text>
              <Text size="sm">
                Rapel: <DateText value={item.dataRapel} />
              </Text>
            </Group>
          ))}
        </Stack>
      )}
    </Card>
  );
}

export function Component() {
  const id = positiveId(useParams().id);
  const { utilizator } = useAuth();
  const query = useQuery({ ...consultatieQuery(id ?? 0), enabled: id !== null });
  const mutation = useConsultatieMutation(id ?? undefined);
  const exam = useRef<ClinicalExamHandle>(null);
  const invoice = useIssueInvoice();
  const dto = query.data;
  const appointmentQuery = useQuery({
    queryKey: ['programari', 'detail', dto?.programareId ?? 0],
    queryFn: async () =>
      (await api.get<ProgramareDto>(`/programari/${dto?.programareId ?? 0}`)).data,
    enabled: !!dto && canSeeAppointment(dto, utilizator?.rol, utilizator?.medicId),
  });
  if (id === null) return <EmptyState text="Identificator invalid." />;
  if (query.isPending)
    return (
      <Stack>
        <Skeleton h={40} />
        <Skeleton h={160} />
        <Skeleton h={320} />
      </Stack>
    );
  if (query.isError || !dto)
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const reason = readonlyReason(dto);
  const close = async () => {
    if (exam.current && !(await exam.current.flush())) {
      notifications.show({
        color: 'red',
        message: 'Corectați examenul clinic înainte de închidere.',
      });
      return;
    }
    confirmAction({
      title: 'Închide consultația',
      destructive: false,
      confirmLabel: 'Închide consultația',
      message: (
        <Stack gap={4}>
          <Text>Diagnostic: {exam.current?.diagnostic().trim() || dto.diagnostic || '—'}</Text>
          <Text>
            Servicii: {dto.servicii.length} · Prescripții: {dto.prescriptii.length} · Vaccinări:{' '}
            {dto.vaccinari.length}
          </Text>
          <Text fw={700}>Total: {formatMoney(dto.totaluri.total)}</Text>
        </Stack>
      ),
      onConfirm: async () => {
        await mutation.mutateAsync({ path: '/inchide' });
        notifications.show({ color: 'teal', message: 'Consultația a fost închisă.' });
      },
    });
  };
  const reopen = () =>
    confirmAction({
      title: 'Redeschide consultația',
      destructive: false,
      confirmLabel: 'Redeschide',
      message: 'Redeschideți consultația pentru modificări?',
      onConfirm: async () => {
        await mutation.mutateAsync({ path: '/redeschide' });
        notifications.show({ color: 'teal', message: 'Consultația a fost redeschisă.' });
      },
    });
  return (
    <div style={{ overflowWrap: 'anywhere' }}>
      <PageHeader
        title={`Consultație — ${formatDateTime(dto.dataOra)}`}
        breadcrumbs={[
          <Anchor component={Link} to="/consultatii" key="list">
            Consultații
          </Anchor>,
          dto.animal.nume,
        ]}
        actions={
          <Group gap="xs">
            <StatusBadge kind="consultatie" value={dto.inchisa ? 'inchisa' : 'deschisa'} />
            {dto.facturaActiva && <Badge variant="outline">{dto.facturaActiva.numar}</Badge>}
            {dto.facturaActiva && <StatusBadge kind="factura" value={dto.facturaActiva.status} />}
          </Group>
        }
      />
      <Stack>
        {reason && <Alert color="gray">{reason}</Alert>}
        <ConsultationHeader dto={dto} appointment={appointmentQuery.data} />
        <Grid>
          <Grid.Col span={{ base: 12, md: 8 }}>
            <Stack>
              <ClinicalExam key={dto.id} ref={exam} dto={dto} locked={mutation.isPending} />
              <ClinicalLines dto={dto} locked={mutation.isPending} />
            </Stack>
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 4 }}>
            <Stack>
              <Card withBorder>
                <Title order={4} mb="xs">
                  Total
                </Title>
                <Group justify="space-between">
                  <Text>Servicii</Text>
                  <Text>{formatMoney(dto.totaluri.servicii)}</Text>
                </Group>
                <Group justify="space-between">
                  <Text>Medicamente eliberate</Text>
                  <Text>{formatMoney(dto.totaluri.medicamente)}</Text>
                </Group>
                <Divider my="xs" />
                <Group justify="space-between">
                  <Text fw={700} size="lg">
                    Total
                  </Text>
                  <Text fw={700} size="xl">
                    {formatMoney(dto.totaluri.total)}
                  </Text>
                </Group>
                <Stack mt="md" gap="xs">
                  {!dto.inchisa && dto.poateModifica && (
                    <Button
                      loading={mutation.isPending}
                      onClick={() => {
                        void close();
                      }}
                    >
                      Închide consultația
                    </Button>
                  )}
                  {canReopen(dto, utilizator?.rol, utilizator?.medicId) && (
                    <Button variant="light" loading={mutation.isPending} onClick={reopen}>
                      Redeschide consultația
                    </Button>
                  )}
                  {dto.inchisa && !dto.facturaActiva && canIssue(utilizator?.rol) && (
                    <Button
                      color="teal"
                      loading={invoice.pending}
                      onClick={() => void invoice.issue(dto.id)}
                    >
                      Emite factura
                    </Button>
                  )}
                  {dto.facturaActiva && (
                    <Button
                      variant="light"
                      component={Link}
                      to={`/facturi/${dto.facturaActiva.id}`}
                    >
                      Vezi factura
                    </Button>
                  )}
                </Stack>
              </Card>
              <RecentHistory dto={dto} />
              <ActiveVaccinations animalId={dto.animal.id} />
            </Stack>
          </Grid.Col>
        </Grid>
      </Stack>
    </div>
  );
}
