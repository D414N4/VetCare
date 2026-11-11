import { Anchor, Button, Drawer, Skeleton, Stack, Text } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import type { ProgramareDto } from '@vetcare/shared';
import { api } from '../../api/client';
import { useAuth } from '../../auth/useAuth';
import { confirmAction, ErrorState, StatusBadge } from '../../components';
import { clinicDate, clinicNow } from '../../utils/dates';
import { formatDateTime, formatPhone, formatTime } from '../../utils/format';
import { notifyError } from '../../utils/errors';
import { useConsultatieMutation } from '../consultatii/api';
import { programareKeys, useSaveProgramare } from './api';
import { canEditProgramare, canMarkAbsent } from './calendar';

export function ProgramareDetailDrawer({
  id,
  onClose,
  onEdit,
  onChanged,
}: {
  id: number;
  onClose: () => void;
  onEdit: (appointment: ProgramareDto) => void;
  onChanged: () => void;
}) {
  const { utilizator } = useAuth();
  const mobile = useMediaQuery('(max-width: 767px)');
  const query = useQuery({
    queryKey: programareKeys.detail(id),
    queryFn: async () => (await api.get<ProgramareDto>(`/programari/${id}`)).data,
  });
  const mutation = useSaveProgramare();
  const start = useConsultatieMutation();
  const navigate = useNavigate();
  const appointment = query.data;
  const edit = appointment && canEditProgramare(utilizator?.rol, appointment);
  const absent = appointment && canMarkAbsent(utilizator?.rol, appointment);
  const startConsultation =
    appointment?.status === 'programata' &&
    (utilizator?.rol === 'admin' ||
      (utilizator?.rol === 'medic' && utilizator.medicId === appointment.medicId)) &&
    clinicDate(appointment.dataOra).format('YYYY-MM-DD') <= clinicNow().format('YYYY-MM-DD');
  const changeStatus = (action: 'anuleaza' | 'neprezentat') => {
    if (!appointment) return;
    confirmAction({
      title: action === 'anuleaza' ? 'Anulează programarea' : 'Marchează neprezentat',
      message:
        action === 'anuleaza'
          ? `Anulați programarea lui ${appointment.animal.nume}?`
          : `Marcați programarea lui ${appointment.animal.nume} ca neprezentat?`,
      confirmLabel: 'Confirmă',
      onConfirm: async () => {
        await mutation.mutateAsync({ id, action });
        notifications.show({
          color: 'teal',
          message:
            action === 'anuleaza'
              ? 'Programarea a fost anulată.'
              : 'Programarea a fost marcată ca neprezentat.',
        });
        onChanged();
      },
    });
  };
  return (
    <Drawer
      opened
      onClose={onClose}
      title="Detalii programare"
      position="right"
      size={mobile ? '100%' : 480}
    >
      {query.isPending && <Skeleton h={320} />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {appointment && (
        <Stack style={{ overflowWrap: 'anywhere' }}>
          <Text>
            <strong>Animal: </strong>
            <Anchor component={Link} to={`/animale/${appointment.animalId}`}>
              {appointment.animal.nume} ({appointment.animal.specie})
            </Anchor>
          </Text>
          <Text>
            <strong>Proprietar: </strong>
            <Anchor component={Link} to={`/proprietari/${appointment.proprietar.id}`}>
              {appointment.proprietar.nume} {appointment.proprietar.prenume}
            </Anchor>
          </Text>
          <Anchor href={`tel:${appointment.proprietar.telefon}`}>
            {formatPhone(appointment.proprietar.telefon)}
          </Anchor>
          <Text>
            <strong>Medic: </strong>Dr. {appointment.medic.prenume} {appointment.medic.nume}
          </Text>
          <Text>
            <strong>Interval: </strong>
            {formatDateTime(appointment.dataOra)} – {formatTime(appointment.dataOraSfarsit)} (
            {appointment.durataMin} min)
          </Text>
          <Text>
            <strong>Motiv: </strong>
            {appointment.motiv}
          </Text>
          <StatusBadge kind="programare" value={appointment.status} />
          <Text>
            <strong>Creat de: </strong>
            {appointment.creatDe?.numeComplet ?? '—'}
          </Text>
          <Text>
            <strong>Creat la: </strong>
            {formatDateTime(appointment.creatLa)}
          </Text>
          {edit && (
            <>
              <Button variant="light" onClick={() => onEdit(appointment)}>
                Editează
              </Button>
              <Button
                color="red"
                variant="light"
                disabled={mutation.isPending}
                onClick={() => changeStatus('anuleaza')}
              >
                Anulează programarea
              </Button>
              {absent && (
                <Button
                  color="orange"
                  variant="light"
                  disabled={mutation.isPending}
                  onClick={() => changeStatus('neprezentat')}
                >
                  Marchează neprezentat
                </Button>
              )}
            </>
          )}
          {startConsultation && (
            <Button
              loading={start.isPending}
              onClick={() => {
                start.mutate(
                  { body: { programareId: appointment.id } },
                  {
                    onSuccess: (result) => void navigate(`/consultatii/${result.id}`),
                    onError: notifyError,
                  },
                );
              }}
            >
              Începe consultația
            </Button>
          )}
          {appointment.status === 'efectuata' && appointment.consultatieId !== null && (
            <Button component={Link} to={`/consultatii/${appointment.consultatieId}`}>
              Deschide consultația
            </Button>
          )}
        </Stack>
      )}
    </Drawer>
  );
}
