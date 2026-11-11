import { FUS_ORAR, type ProgramareDto, type Rol } from '@vetcare/shared';
import { calendarDay, clinicDate, clinicNow, dayjs } from '../../utils/dates';
import type { FreeSlot, UpdateProgramareBody } from './api';

export const DURATIONS = [15, 30, 45, 60, 90, 120, 180, 240];
export const BUSINESS_HOURS = {
  daysOfWeek: [1, 2, 3, 4, 5],
  startTime: '09:00',
  endTime: '17:00',
};
export const BUSINESS_MESSAGE =
  'Programarea trebuie să fie de luni până vineri, între 09:00 și 17:00.';
export const STEP_MESSAGE = 'Ora și durata trebuie să fie multipli de 15 minute.';
export const PAST_MESSAGE = 'Programarea nu poate fi în trecut.';
export const ACTIVE_MESSAGE = 'Animalul sau medicul selectat este inactiv.';
export const canManageProgramari = (role: Rol | undefined) =>
  role === 'admin' || role === 'receptie';
export const canEditProgramare = (role: Rol | undefined, appointment: ProgramareDto) =>
  canManageProgramari(role) && appointment.status === 'programata';
export const canMarkAbsent = (
  role: Rol | undefined,
  appointment: ProgramareDto,
  now = new Date(),
) => canEditProgramare(role, appointment) && new Date(appointment.dataOra) < now;
export const clinicDay = (date: Date) => clinicDate(date.toISOString()).format('YYYY-MM-DD');
export function calendarSelectionStart(date: Date, allDay: boolean) {
  return allDay
    ? dayjs.tz(`${clinicDay(date)} 09:00`, 'YYYY-MM-DD HH:mm', FUS_ORAR).toDate()
    : new Date(date);
}
export interface SchedulingValues {
  medicId: number | null;
  data: string | null;
  dataOra: string | null;
  durataMin: number | string;
}
export function hasSchedulingChanges(
  appointment: ProgramareDto | undefined,
  values: SchedulingValues,
) {
  return (
    !appointment ||
    values.medicId !== appointment.medicId ||
    values.data !== clinicDay(new Date(appointment.dataOra)) ||
    !values.dataOra ||
    new Date(values.dataOra).getTime() !== new Date(appointment.dataOra).getTime() ||
    Number(values.durataMin) !== appointment.durataMin
  );
}
export function programareUpdateBody(
  appointment: ProgramareDto,
  values: SchedulingValues & { motiv: string },
): UpdateProgramareBody {
  const body = { motiv: values.motiv.trim() };
  return hasSchedulingChanges(appointment, values)
    ? {
        ...body,
        medicId: values.medicId!,
        dataOra: new Date(values.dataOra!).toISOString(),
        durataMin: Number(values.durataMin),
      }
    : body;
}
export function calendarMedicFilter(activeIds: number[], selectedIds: string[] | null) {
  const selected = activeIds.filter((id) => selectedIds?.includes(String(id)));
  return selectedIds === null || activeIds.length === 0 || selected.length === activeIds.length
    ? undefined
    : selected;
}
export function calendarRange(start: Date, exclusiveEnd: Date) {
  return {
    de: clinicDay(start),
    pana: calendarDay(exclusiveEnd.toISOString()).subtract(1, 'day').format('YYYY-MM-DD'),
  };
}
export function validateInterval(start: Date, duration: number, now = new Date()) {
  if (!Number.isFinite(start.getTime()) || duration < 15 || duration > 240 || duration % 15 !== 0)
    return STEP_MESSAGE;
  const local = clinicDate(start.toISOString());
  if (local.minute() % 15 !== 0 || local.second() !== 0 || local.millisecond() !== 0)
    return STEP_MESSAGE;
  const end = local.add(duration, 'minute');
  if (
    [0, 6].includes(local.day()) ||
    local.hour() < 9 ||
    local.hour() * 60 + local.minute() + duration > 17 * 60 ||
    local.format('YYYY-MM-DD') !== end.format('YYYY-MM-DD')
  )
    return BUSINESS_MESSAGE;
  if (start < now) return PAST_MESSAGE;
  return null;
}
export function validateDate(value: string | null) {
  if (!value) return 'Data este obligatorie.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !dayjs(value, 'YYYY-MM-DD', true).isValid())
    return 'Data nu este validă.';
  const date = clinicDate(value);
  if (!date.isValid() || date.format('YYYY-MM-DD') !== value) return 'Data nu este validă.';
  if ([0, 6].includes(date.day())) return BUSINESS_MESSAGE;
  return value < clinicNow().format('YYYY-MM-DD') ? PAST_MESSAGE : null;
}
export function isInactiveSelection({
  animalActive,
  ownerActive,
  medicId,
  activeMedicIds,
}: {
  animalActive?: boolean;
  ownerActive?: boolean;
  medicId: number | null;
  activeMedicIds?: number[];
}) {
  return (
    animalActive === false ||
    ownerActive === false ||
    (activeMedicIds !== undefined && medicId !== null && !activeMedicIds.includes(medicId))
  );
}
export function availableSlots(
  slots: FreeSlot[],
  appointment: ProgramareDto | undefined,
  medicId: number | null,
  day: string | null,
  duration: number,
  dayAppointments?: ProgramareDto[],
) {
  const result = slots.map((slot) => ({
    start: new Date(slot.start).toISOString(),
    sfarsit: new Date(slot.sfarsit).toISOString(),
  }));
  if (
    appointment?.status === 'programata' &&
    appointment.medicId === medicId &&
    clinicDay(new Date(appointment.dataOra)) === day
  ) {
    const addSlot = (start: Date) => {
      const iso = start.toISOString();
      if (!result.some((slot) => slot.start === iso))
        result.push({
          start: iso,
          sfarsit: new Date(start.getTime() + duration * 60_000).toISOString(),
        });
    };
    if (appointment.durataMin === duration) addSlot(new Date(appointment.dataOra));
    // The free-slots endpoint counts this appointment as busy; release its interval only with complete day data.
    if (dayAppointments !== undefined && day && !validateDate(day)) {
      const others = dayAppointments.filter(
        (item) =>
          item.id !== appointment.id &&
          item.medicId === medicId &&
          ['programata', 'efectuata'].includes(item.status),
      );
      const ownStart = new Date(appointment.dataOra).getTime();
      const ownEnd = new Date(appointment.dataOraSfarsit).getTime();
      for (let minute = 9 * 60; minute + duration <= 17 * 60; minute += 15) {
        const start = clinicDate(day)
          .hour(Math.floor(minute / 60))
          .minute(minute % 60)
          .toDate();
        const end = start.getTime() + duration * 60_000;
        const blockedOnlyBySelf =
          start.getTime() < ownEnd &&
          end > ownStart &&
          !others.some(
            (item) =>
              start.getTime() < new Date(item.dataOraSfarsit).getTime() &&
              end > new Date(item.dataOra).getTime(),
          );
        if (blockedOnlyBySelf && !validateInterval(start, duration)) addSlot(start);
      }
    }
  }
  return result.sort((a, b) => a.start.localeCompare(b.start));
}
// FullCalendar has already applied the move locally. Roll it back exactly once unless persisted.
export function revertibleChange(revert: () => void) {
  let settled = false;
  let saving: Promise<boolean> | null = null;
  const cancel = () => {
    if (!settled) {
      settled = true;
      revert();
    }
  };
  return {
    cancel,
    confirm(save: () => Promise<unknown>): Promise<boolean> {
      if (settled) return Promise.resolve(false);
      if (saving) return saving;
      saving = (async () => {
        try {
          await save();
          settled = true;
          return true;
        } catch (error) {
          cancel();
          throw error;
        }
      })();
      return saving;
    },
  };
}
