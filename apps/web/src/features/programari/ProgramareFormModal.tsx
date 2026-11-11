import { Alert, Autocomplete, Button, Fieldset, Group, Modal, Select, Stack } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { useQuery } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import axios from 'axios';
import type { AnimalDto, ProgramareDto } from '@vetcare/shared';
import { useAuth } from '../../auth/useAuth';
import {
  AsyncEntitySelect,
  ErrorState,
  MedicSelect,
  useDirtyGuard,
  type MedicOption,
} from '../../components';
import { api } from '../../api/client';
import { queryKeys } from '../../api/query-keys';
import { clinicDate, clinicNow } from '../../utils/dates';
import { applyFormErrors } from '../../utils/errors';
import { formatTime } from '../../utils/format';
import { useAnimal } from '../animale/api';
import { closeCatalogForm, validateLength } from '../medici/catalog';
import { calendarQuery, slotsQuery, useSaveProgramare } from './api';
import {
  ACTIVE_MESSAGE,
  availableSlots,
  canEditProgramare,
  canManageProgramari,
  clinicDay,
  DURATIONS,
  isInactiveSelection,
  hasSchedulingChanges,
  programareUpdateBody,
  validateDate,
  validateInterval,
} from './calendar';

export interface ProgramarePrefill {
  animal?: AnimalDto;
  ownerActive?: boolean;
  start?: Date;
  duration?: number;
  medicId?: number;
  motiv?: string;
}
interface FormValues {
  animalId: number | null;
  medicId: number | null;
  data: string | null;
  durataMin: string;
  dataOra: string | null;
  motiv: string;
}
export function applyProgramareFormError(
  form: {
    setErrors: (errors: Record<string, string>) => void;
    setFieldValue: (field: 'dataOra', value: null) => void;
  },
  error: unknown,
  reloadSlots: () => void,
) {
  if (axios.isAxiosError(error) && error.response?.status === 409) {
    form.setFieldValue('dataOra', null);
    reloadSlots();
  }
  applyFormErrors(form, error);
}
export function ProgramareFormModal({
  appointment,
  prefill = {},
  onClose,
  onSaved,
}: {
  appointment?: ProgramareDto;
  prefill?: ProgramarePrefill;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const { utilizator } = useAuth();
  const mutation = useSaveProgramare();
  const initialStart = appointment ? new Date(appointment.dataOra) : prefill.start;
  const form = useForm<FormValues>({
    initialValues: {
      animalId: appointment?.animalId ?? prefill.animal?.id ?? null,
      medicId: appointment?.medicId ?? prefill.medicId ?? null,
      data: initialStart ? clinicDay(initialStart) : clinicNow().format('YYYY-MM-DD'),
      durataMin: String(appointment?.durataMin ?? prefill.duration ?? 30),
      dataOra: initialStart?.toISOString() ?? null,
      motiv: appointment?.motiv ?? prefill.motiv ?? '',
    },
    validate: {
      animalId: (value) => (value ? null : 'Animalul este obligatoriu.'),
      medicId: (value) => (value ? null : 'Medicul este obligatoriu.'),
      data: (value, values) =>
        hasSchedulingChanges(appointment, values) ? validateDate(value) : null,
      durataMin: (value) =>
        DURATIONS.includes(Number(value)) || Number(value) === appointment?.durataMin
          ? null
          : 'Durata nu este validă.',
      dataOra: (value, values) => {
        if (!hasSchedulingChanges(appointment, values)) return null;
        if (!value) return 'Ora este obligatorie.';
        const error = validateInterval(new Date(value), Number(values.durataMin));
        if (error) return error;
        return slots.some((slot) => slot.start === value) ? null : 'Alegeți un interval liber.';
      },
      motiv: (value) =>
        validateLength(value, 3, 255, 'Motivul trebuie să aibă între 3 și 255 de caractere.'),
    },
  });
  const animal = useAnimal(form.values.animalId);
  const doctors = useQuery({
    queryKey: queryKeys.options('medici', {}),
    queryFn: async () => (await api.get<MedicOption[]>('/medici/optiuni')).data,
  });
  const guard = useDirtyGuard(form.isDirty());
  const allowed =
    canManageProgramari(utilizator?.rol) &&
    (!appointment || canEditProgramare(utilizator?.rol, appointment));
  const isPrefilledAnimal = form.values.animalId === prefill.animal?.id;
  const knownInactive = isInactiveSelection({
    animalActive: animal.data?.activ ?? (isPrefilledAnimal ? prefill.animal?.activ : undefined),
    ownerActive: isPrefilledAnimal ? prefill.ownerActive : undefined,
    medicId: form.values.medicId,
    activeMedicIds: doctors.isSuccess ? doctors.data.map((doctor) => doctor.id) : undefined,
  });
  const schedulingChanged = hasSchedulingChanges(appointment, form.values);
  const inactive = schedulingChanged && knownInactive;
  const canLoadSlots =
    doctors.isSuccess &&
    (!appointment || animal.isSuccess) &&
    !knownInactive &&
    form.values.medicId !== null &&
    !validateDate(form.values.data) &&
    (!appointment || schedulingChanged || new Date(appointment.dataOra).getTime() >= Date.now());
  const slotQuery = useQuery({
    ...slotsQuery({
      medicId: form.values.medicId,
      data: form.values.data,
      durataMin: Number(form.values.durataMin),
    }),
    enabled: canLoadSlots,
  });
  const needsDayAppointments =
    canLoadSlots &&
    !!appointment &&
    appointment.medicId === form.values.medicId &&
    clinicDay(new Date(appointment.dataOra)) === form.values.data;
  const dayQuery = useQuery({
    ...calendarQuery({
      de: form.values.data ?? '',
      pana: form.values.data ?? '',
      medicId: form.values.medicId === null ? [] : [form.values.medicId],
      status: ['programata', 'efectuata'],
    }),
    enabled: needsDayAppointments,
  });
  const slots = availableSlots(
    canLoadSlots ? (slotQuery.data ?? []) : [],
    appointment,
    form.values.medicId,
    form.values.data,
    Number(form.values.durataMin),
    needsDayAppointments && dayQuery.isSuccess && !dayQuery.isFetching ? dayQuery.data : undefined,
  );
  const slotsLoading =
    canLoadSlots && (slotQuery.isFetching || (needsDayAppointments && dayQuery.isFetching));
  const slotsError =
    canLoadSlots && (slotQuery.isError || (needsDayAppointments && dayQuery.isError));
  const readyToSave =
    !schedulingChanged ||
    (!inactive &&
      animal.isSuccess &&
      doctors.isSuccess &&
      slotQuery.isSuccess &&
      !slotsLoading &&
      (!needsDayAppointments || dayQuery.isSuccess));
  const close = () => {
    if (!mutation.isPending) closeCatalogForm(form.isDirty(), onClose);
  };
  const changeSlotField = (
    field: 'medicId' | 'data' | 'durataMin',
    value: number | string | null,
  ) => {
    form.setFieldValue(field, value);
    form.setFieldValue('dataOra', null);
  };
  const selectedAnimal = appointment
    ? {
        id: appointment.animalId,
        eticheta: `${appointment.animal.nume} (${appointment.animal.specie}) — ${appointment.proprietar.nume} ${appointment.proprietar.prenume}`,
      }
    : prefill.animal
      ? {
          id: prefill.animal.id,
          eticheta: `${prefill.animal.nume} (${prefill.animal.specie}) — ${prefill.animal.proprietar.nume} ${prefill.animal.proprietar.prenume}`,
        }
      : undefined;
  return (
    <>
      <Modal
        opened
        title={appointment ? 'Editează programarea' : 'Programare nouă'}
        onClose={close}
        closeOnEscape={!mutation.isPending}
        closeOnClickOutside={!mutation.isPending}
        withCloseButton={!mutation.isPending}
      >
        <form
          noValidate
          onSubmit={form.onSubmit(async (values) => {
            if (!allowed || !readyToSave) return;
            const body = {
              medicId: values.medicId!,
              dataOra: new Date(values.dataOra!).toISOString(),
              durataMin: Number(values.durataMin),
              motiv: values.motiv.trim(),
            };
            try {
              await mutation.mutateAsync(
                appointment
                  ? { id: appointment.id, body: programareUpdateBody(appointment, values) }
                  : { body: { ...body, animalId: values.animalId! } },
              );
              notifications.show({ color: 'teal', message: 'Programarea a fost salvată.' });
              onClose();
              onSaved?.();
            } catch (error) {
              applyProgramareFormError(form, error, () => {
                if (canLoadSlots) void slotQuery.refetch();
                if (needsDayAppointments) void dayQuery.refetch();
              });
            }
          })}
        >
          <Fieldset disabled={mutation.isPending || !allowed} variant="unstyled">
            <Stack>
              <AsyncEntitySelect
                resource="animale"
                label="Animal"
                required
                disabled={!!appointment}
                selectedOption={selectedAnimal}
                {...form.getInputProps('animalId')}
                value={form.values.animalId}
                onChange={(value) => form.setFieldValue('animalId', value)}
              />
              {animal.isError && (
                <ErrorState error={animal.error} onRetry={() => void animal.refetch()} />
              )}
              {inactive && <Alert color="red">{ACTIVE_MESSAGE}</Alert>}
              <MedicSelect
                required
                selectedOption={
                  appointment
                    ? {
                        id: appointment.medicId,
                        eticheta: `Dr. ${appointment.medic.prenume} ${appointment.medic.nume}`,
                      }
                    : undefined
                }
                {...form.getInputProps('medicId')}
                value={form.values.medicId}
                onChange={(value) => changeSlotField('medicId', value)}
              />
              <DatePickerInput
                label="Data"
                required
                locale="ro"
                valueFormat="DD.MM.YYYY"
                minDate={clinicNow().format('YYYY-MM-DD')}
                excludeDate={(date) => [0, 6].includes(clinicDate(date).day())}
                {...form.getInputProps('data')}
                onChange={(value) => changeSlotField('data', value)}
              />
              <Select
                label="Durată"
                required
                allowDeselect={false}
                data={[
                  ...(appointment && !DURATIONS.includes(appointment.durataMin)
                    ? [
                        {
                          value: String(appointment.durataMin),
                          label: `${appointment.durataMin} min (durata curentă)`,
                          disabled: true,
                        },
                      ]
                    : []),
                  ...DURATIONS.map((duration) => ({
                    value: String(duration),
                    label: `${duration} min`,
                  })),
                ]}
                {...form.getInputProps('durataMin')}
                onChange={(value) => changeSlotField('durataMin', value ?? '30')}
              />
              <Select
                label="Ora"
                required
                disabled={!form.values.medicId || slotsLoading || slotsError}
                data={slots.map((slot) => ({ value: slot.start, label: formatTime(slot.start) }))}
                description={
                  slotsLoading
                    ? 'Se încarcă intervalele libere…'
                    : canLoadSlots && slotQuery.isSuccess && !slots.length && !slotsError
                      ? 'Medicul nu are intervale libere în această zi.'
                      : undefined
                }
                {...form.getInputProps('dataOra')}
              />
              {appointment &&
                !schedulingChanged &&
                clinicDay(new Date(appointment.dataOra)) === clinicNow().format('YYYY-MM-DD') &&
                new Date(appointment.dataOra).getTime() < Date.now() && (
                  <Button
                    variant="subtle"
                    size="xs"
                    disabled={knownInactive}
                    onClick={() => form.setFieldValue('dataOra', null)}
                  >
                    Alege o oră viitoare
                  </Button>
                )}
              {canLoadSlots && slotQuery.isError && (
                <ErrorState error={slotQuery.error} onRetry={() => void slotQuery.refetch()} />
              )}
              {needsDayAppointments && dayQuery.isError && (
                <ErrorState error={dayQuery.error} onRetry={() => void dayQuery.refetch()} />
              )}
              <Autocomplete
                label="Motiv"
                required
                maxLength={255}
                data={[
                  'Consultație',
                  'Control',
                  'Vaccinare',
                  'Rapel vaccin',
                  'Deparazitare',
                  'Analize',
                  'Intervenție chirurgicală',
                  'Toaletare',
                ]}
                {...form.getInputProps('motiv')}
              />
              <Group justify="end">
                <Button variant="default" onClick={close}>
                  Anulează
                </Button>
                <Button type="submit" loading={mutation.isPending} disabled={!readyToSave}>
                  Salvează
                </Button>
              </Group>
            </Stack>
          </Fieldset>
        </form>
      </Modal>
      {guard}
    </>
  );
}
