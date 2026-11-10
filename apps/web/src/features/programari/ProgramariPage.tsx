import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Chip,
  Group,
  Modal,
  Skeleton,
  Stack,
  Switch,
  Text,
  useMantineTheme,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import roLocale from '@fullcalendar/core/locales/ro';
import type { EventChangeArg, EventSourceFunc } from '@fullcalendar/core';
import { FUS_ORAR, type ProgramareDto, type StatusProgramare } from '@vetcare/shared';
import { api } from '../../api/client';
import { queryKeys } from '../../api/query-keys';
import { useAuth } from '../../auth/useAuth';
import { ErrorState, PageHeader, type MedicOption } from '../../components';
import { notifyError } from '../../utils/errors';
import { formatDateTime } from '../../utils/format';
import { calendarQuery, useSaveProgramare } from './api';
import {
  BUSINESS_HOURS,
  DURATIONS,
  calendarRange,
  calendarSelectionStart,
  calendarMedicFilter,
  canEditProgramare,
  canManageProgramari,
  revertibleChange,
  validateInterval,
} from './calendar';
import { ProgramareDetailDrawer } from './ProgramareDetailDrawer';
import { ProgramareFormModal, type ProgramarePrefill } from './ProgramareFormModal';
import './programari.css';
import { clinicTimeZonePlugin } from './clinic-time-zone';

interface PendingMove {
  appointment: ProgramareDto;
  start: Date;
  duration: number;
  transaction: ReturnType<typeof revertibleChange>;
}
const palette = ['teal', 'blue', 'grape', 'orange', 'cyan', 'pink', 'lime', 'indigo'] as const;
export function Component() {
  const { utilizator } = useAuth();
  const manage = canManageProgramari(utilizator?.rol);
  const ownMedicId = utilizator?.medicId;
  const mobile = useMediaQuery('(max-width: 767px)', false, { getInitialValueInEffect: false });
  const theme = useMantineTheme();
  const client = useQueryClient();
  const calendar = useRef<FullCalendar>(null);
  const [selectedDoctors, setSelectedDoctors] = useState<string[] | null>(null);
  const [showCancelled, setShowCancelled] = useState(false);
  const [calendarError, setCalendarError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [form, setForm] = useState<{
    appointment?: ProgramareDto;
    prefill?: ProgramarePrefill;
  } | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [move, setMove] = useState<PendingMove | null>(null);
  const pendingMove = useRef<PendingMove | null>(null);
  const lastFeedback = useRef({ message: '', at: 0 });
  const mutation = useSaveProgramare();
  const doctors = useQuery({
    queryKey: queryKeys.options('medici', {}),
    queryFn: async () => (await api.get<MedicOption[]>('/medici/optiuni')).data,
  });
  const sortedDoctors = useMemo(
    () => [...(doctors.data ?? [])].sort((a, b) => a.id - b.id),
    [doctors.data],
  );
  const doctorIds = useMemo(
    () =>
      selectedDoctors === null
        ? sortedDoctors.map((doctor) => doctor.id)
        : sortedDoctors
            .filter((doctor) => selectedDoctors.includes(String(doctor.id)))
            .map((doctor) => doctor.id),
    [selectedDoctors, sortedDoctors],
  );
  const medicFilter = calendarMedicFilter(
    sortedDoctors.map((doctor) => doctor.id),
    selectedDoctors,
  );
  const idsKey = medicFilter?.join(',') ?? '*';
  const doctorsReady = !manage || doctors.isSuccess;
  const events: EventSourceFunc = useCallback(
    (info, success, failure) => {
      const ids = manage
        ? idsKey === '*'
          ? undefined
          : idsKey.split(',').filter(Boolean).map(Number)
        : ownMedicId
          ? [ownMedicId]
          : [];
      if (!doctorsReady || ids?.length === 0) {
        setCalendarError(null);
        success([]);
        setEmpty(doctorsReady);
        return;
      }
      const status: StatusProgramare[] = showCancelled
        ? ['programata', 'efectuata', 'anulata', 'neprezentat']
        : ['programata', 'efectuata'];
      void client
        .fetchQuery({
          ...calendarQuery({ ...calendarRange(info.start, info.end), medicId: ids, status }),
          staleTime: 30_000,
        })
        .then((items) => {
          setCalendarError(null);
          setEmpty(items.length === 0);
          success(
            items.map((appointment) => ({
              id: String(appointment.id),
              title: appointment.animal.nume,
              start: appointment.dataOra,
              end: appointment.dataOraSfarsit,
              editable: canEditProgramare(utilizator?.rol, appointment),
              extendedProps: { appointment },
              classNames: [`appointment-${appointment.status}`],
            })),
          );
        })
        .catch((error: unknown) => {
          setCalendarError(error);
          setEmpty(false);
          failure(
            error instanceof Error ? error : new Error('Programările nu au putut fi încărcate.'),
          );
        });
    },
    [client, doctorsReady, idsKey, manage, ownMedicId, showCancelled, utilizator?.rol],
  );
  const refresh = () => calendar.current?.getApi().refetchEvents();
  useEffect(() => {
    const api = calendar.current?.getApi();
    const view = mobile ? 'timeGridDay' : 'timeGridWeek';
    if (!api || api.view.type === view) return;
    // Run FullCalendar's synchronous React updates outside React's commit.
    const frame = requestAnimationFrame(() => api.changeView(view));
    return () => cancelAnimationFrame(frame);
  }, [mobile]);
  useEffect(() => () => pendingMove.current?.transaction.cancel(), []);
  const feedback = (message: string) => {
    const now = Date.now();
    if (lastFeedback.current.message !== message || now - lastFeedback.current.at > 1500) {
      notifications.show({ color: 'red', message });
      lastFeedback.current = { message, at: now };
    }
  };
  const openSelection = (start: Date, duration: number) => {
    const error = validateInterval(start, duration);
    if (error) return feedback(error);
    if (!DURATIONS.includes(duration))
      return feedback('Selectați o durată de 15, 30, 45, 60, 90, 120, 180 sau 240 de minute.');
    setForm({
      prefill: { start, duration, ...(doctorIds.length === 1 ? { medicId: doctorIds[0] } : {}) },
    });
  };
  const cancelMove = () => {
    if (mutation.isPending) return;
    pendingMove.current?.transaction.cancel();
    pendingMove.current = null;
    setMove(null);
  };
  const proposeMove = (info: Pick<EventChangeArg, 'event' | 'revert'>) => {
    const appointment = info.event.extendedProps.appointment as ProgramareDto;
    const start = info.event.start;
    const end = info.event.end;
    if (!canEditProgramare(utilizator?.rol, appointment) || !start || !end || pendingMove.current) {
      info.revert();
      return;
    }
    const duration = (end.getTime() - start.getTime()) / 60_000;
    const error = validateInterval(start, duration);
    if (error) {
      info.revert();
      feedback(error);
      return;
    }
    const next = { appointment, start, duration, transaction: revertibleChange(info.revert) };
    pendingMove.current = next;
    setMove(next);
  };
  return (
    <Stack className="programari-page">
      <PageHeader
        title="Programări"
        actions={manage ? <Button onClick={() => setForm({})}>Programare nouă</Button> : undefined}
      />
      {manage && (
        <>
          {doctors.isPending && <Skeleton h={36} />}
          {doctors.isError && (
            <ErrorState error={doctors.error} onRetry={() => void doctors.refetch()} />
          )}
          {doctors.isSuccess && (
            <Chip.Group multiple value={doctorIds.map(String)} onChange={setSelectedDoctors}>
              <Group gap="xs" aria-label="Filtrează după medici">
                {sortedDoctors.map((doctor, index) => (
                  <Chip
                    key={doctor.id}
                    value={String(doctor.id)}
                    color={palette[index % palette.length]}
                  >
                    {doctor.eticheta}
                  </Chip>
                ))}
                {!sortedDoctors.length && <Text c="dimmed">Nu există medici activi.</Text>}
              </Group>
            </Chip.Group>
          )}
        </>
      )}
      {!manage && !ownMedicId && (
        <Alert color="red">Contul nu are un medic asociat. Programările nu pot fi încărcate.</Alert>
      )}
      <Switch
        label="Arată anulate și neprezentări"
        checked={showCancelled}
        onChange={(event) => setShowCancelled(event.currentTarget.checked)}
      />
      <Text size="sm" c="dimmed">
        Programul clinicii: luni–vineri, 09:00–17:00. Selecțiile și mutările în afara acestui
        interval sunt refuzate.
      </Text>
      {calendarError !== null && <ErrorState error={calendarError} onRetry={refresh} />}
      {loading && (
        <Text role="status" size="sm">
          Se încarcă programările…
        </Text>
      )}
      {empty && !loading && (
        <Text c="dimmed">Nu există programări pentru intervalul și filtrele selectate.</Text>
      )}
      <Card p={{ base: 'xs', sm: 'md' }} className="programari-calendar">
        <FullCalendar
          ref={calendar}
          plugins={[timeGridPlugin, dayGridPlugin, interactionPlugin, clinicTimeZonePlugin]}
          locale={roLocale}
          initialView={mobile ? 'timeGridDay' : 'timeGridWeek'}
          headerToolbar={{
            left: 'prev,next today',
            center: 'title',
            right: 'timeGridDay,timeGridWeek,dayGridMonth',
          }}
          firstDay={1}
          hiddenDays={[0, 6]}
          slotMinTime="08:00"
          slotMaxTime="18:00"
          slotDuration="00:15"
          snapDuration="00:15"
          businessHours={BUSINESS_HOURS}
          selectConstraint="businessHours"
          eventConstraint="businessHours"
          selectable={manage && !move}
          editable={manage && !move}
          nowIndicator
          allDaySlot={false}
          timeZone={FUS_ORAR}
          eventTimeFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
          height="auto"
          events={events}
          loading={setLoading}
          selectAllow={(info) => {
            const start = calendarSelectionStart(info.start, info.allDay);
            const duration = info.allDay
              ? 30
              : (info.end.getTime() - info.start.getTime()) / 60_000;
            const error = validateInterval(start, duration);
            if (error) feedback(error);
            return !error;
          }}
          dateClick={(info) => {
            if (!manage || move) return;
            const start = calendarSelectionStart(info.date, info.allDay);
            openSelection(start, 30);
          }}
          select={(info) => {
            if (info.allDay) {
              const start = calendarSelectionStart(info.start, true);
              openSelection(start, 30);
            } else {
              openSelection(info.start, (info.end.getTime() - info.start.getTime()) / 60_000);
            }
            calendar.current?.getApi().unselect();
          }}
          eventClick={(info) => setDetailId(Number(info.event.id))}
          eventDrop={proposeMove}
          eventResize={proposeMove}
          eventAllow={(info, event) => {
            if (!event || !manage || move) return false;
            const appointment = event.extendedProps.appointment as ProgramareDto;
            const error = validateInterval(
              info.start,
              (info.end.getTime() - info.start.getTime()) / 60_000,
            );
            if (error) feedback(error);
            return canEditProgramare(utilizator?.rol, appointment) && !error;
          }}
          eventContent={(info) => {
            const appointment = info.event.extendedProps.appointment as ProgramareDto;
            const index = Math.max(
              0,
              sortedDoctors.findIndex((doctor) => doctor.id === appointment.medicId),
            );
            const color = theme.colors[palette[index % palette.length]][6];
            return (
              <div
                className="appointment-content"
                style={{ borderLeftColor: color, backgroundColor: `${color}26` }}
              >
                <strong>
                  {appointment.status === 'efectuata' ? '✓ ' : ''}
                  {info.timeText} {appointment.animal.nume} ({appointment.animal.specie})
                </strong>
                <div>
                  {appointment.proprietar.nume} {appointment.proprietar.prenume}
                </div>
              </div>
            );
          }}
        />
      </Card>
      {detailId !== null && (
        <ProgramareDetailDrawer
          id={detailId}
          onClose={() => setDetailId(null)}
          onChanged={refresh}
          onEdit={(appointment) => {
            setDetailId(null);
            setForm({ appointment });
          }}
        />
      )}
      {form && <ProgramareFormModal {...form} onClose={() => setForm(null)} onSaved={refresh} />}
      <Modal
        opened={move !== null}
        onClose={cancelMove}
        title="Confirmă modificarea"
        closeOnEscape={!mutation.isPending}
        closeOnClickOutside={!mutation.isPending}
        withCloseButton={!mutation.isPending}
      >
        {move && (
          <Stack>
            <Text>
              Mutați programarea lui {move.appointment.animal.nume} la{' '}
              {formatDateTime(move.start.toISOString())}?
            </Text>
            <Text size="sm">Durată: {move.duration} min</Text>
            <Group justify="end">
              <Button variant="default" disabled={mutation.isPending} onClick={cancelMove}>
                Anulează
              </Button>
              <Button
                loading={mutation.isPending}
                onClick={async () => {
                  try {
                    const persisted = await move.transaction.confirm(() =>
                      mutation.mutateAsync({
                        id: move.appointment.id,
                        body: { dataOra: move.start.toISOString(), durataMin: move.duration },
                      }),
                    );
                    if (persisted) {
                      notifications.show({ color: 'teal', message: 'Programarea a fost salvată.' });
                      refresh();
                    }
                  } catch (error) {
                    notifyError(error);
                  } finally {
                    pendingMove.current = null;
                    setMove(null);
                  }
                }}
              >
                Confirmă
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </Stack>
  );
}
