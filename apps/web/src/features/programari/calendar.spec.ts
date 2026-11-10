import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProgramareDto, StatusProgramare } from '@vetcare/shared';
import {
  ACTIVE_MESSAGE,
  availableSlots,
  BUSINESS_MESSAGE,
  calendarRange,
  calendarMedicFilter,
  canEditProgramare,
  canManageProgramari,
  canMarkAbsent,
  clinicDay,
  DURATIONS,
  isInactiveSelection,
  hasSchedulingChanges,
  programareUpdateBody,
  PAST_MESSAGE,
  revertibleChange,
  STEP_MESSAGE,
  validateDate,
  validateInterval,
} from './calendar';

const appointment: ProgramareDto = {
  id: 8,
  animalId: 3,
  animal: { id: 3, nume: 'Rex', specie: 'Câine' },
  proprietar: { id: 7, nume: 'Popescu', prenume: 'Ion', telefon: '0722123456' },
  medicId: 2,
  medic: { id: 2, nume: 'Ionescu', prenume: 'Ana' },
  dataOra: '2026-11-10T07:00:00.000Z',
  dataOraSfarsit: '2026-11-10T07:30:00.000Z',
  durataMin: 30,
  motiv: 'Control',
  status: 'programata',
  consultatieId: null,
  creatDe: { id: 1, numeComplet: 'Administrator' },
  creatLa: '2026-11-01T10:00:00.000Z',
};
const before = new Date('2026-01-01T00:00:00Z');
const validate = (date: string, duration = 15) =>
  validateInterval(new Date(date), duration, before);
afterEach(() => vi.useRealTimers());
describe('BR-10–BR-12: intervale în Europe/Bucharest', () => {
  it('BR-10: refuză 08:00/08:59, 17:00 și weekend; acceptă granițele 09:00 și 16:45+15', () => {
    expect(validate('2026-11-10T06:00:00Z')).toBe(BUSINESS_MESSAGE);
    expect(validate('2026-11-10T06:59:00Z')).toBe(STEP_MESSAGE);
    expect(validate('2026-11-10T07:00:00Z')).toBeNull();
    expect(validate('2026-11-10T14:45:00Z')).toBeNull();
    expect(validate('2026-11-10T14:45:00Z', 30)).toBe(BUSINESS_MESSAGE);
    expect(validate('2026-11-10T15:00:00Z')).toBe(BUSINESS_MESSAGE);
    expect(validate('2026-11-14T07:00:00Z')).toBe(BUSINESS_MESSAGE);
    expect(validate('2026-11-15T07:00:00Z')).toBe(BUSINESS_MESSAGE);
  });
  it('BR-10: aplică ora de vară/iarnă a României, nu a procesului de teste', () => {
    expect(validate('2026-03-27T07:00:00Z')).toBeNull();
    expect(validate('2026-03-30T06:00:00Z')).toBeNull();
    expect(validate('2026-10-23T06:00:00Z')).toBeNull();
    expect(validate('2026-10-26T07:00:00Z')).toBeNull();
    expect(validate('2026-03-30T05:00:00Z')).toBe(BUSINESS_MESSAGE);
  });
  it('BR-11: validează pasul, durata 15–240 și secundele', () => {
    for (const duration of [0, 14, 16, 245, 300, NaN])
      expect(validate('2026-11-10T07:00:00Z', duration)).toBe(STEP_MESSAGE);
    expect(validate('2026-11-10T07:05:00Z')).toBe(STEP_MESSAGE);
    expect(validate('2026-11-10T07:00:01Z')).toBe(STEP_MESSAGE);
    expect(validate('2026-11-10T07:00:00.001Z')).toBe(STEP_MESSAGE);
    expect(validate('invalid')).toBe(STEP_MESSAGE);
    expect(validate('2026-11-10T07:00:00Z', 240)).toBeNull();
    expect(validate('2026-11-10T07:00:00Z', 75)).toBeNull();
    expect(DURATIONS).toEqual([15, 30, 45, 60, 90, 120, 180, 240]);
  });
  it('BR-12: nu permite un început în trecut; permite exact momentul curent', () => {
    const now = new Date('2026-11-10T07:00:00Z');
    expect(validateInterval(new Date('2026-11-10T06:45:00Z'), 15, now)).toBe(BUSINESS_MESSAGE);
    expect(validateInterval(now, 15, now)).toBeNull();
    expect(validateInterval(now, 15, new Date(now.getTime() + 1))).toBe(PAST_MESSAGE);
  });
  it('validează datele din formular și azi în fusul clinicii', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-09T22:30:00Z'));
    expect(validateDate(null)).toBe('Data este obligatorie.');
    expect(validateDate('2026-11-09')).toBe(PAST_MESSAGE);
    expect(validateDate('2026-11-10')).toBeNull();
    expect(validateDate('2026-11-14')).toBe(BUSINESS_MESSAGE);
    expect(validateDate('2026-02-31')).toBe('Data nu este validă.');
    expect(validateDate('2026-99-99')).toBe('Data nu este validă.');
    expect(validateDate('greșit')).toBe('Data nu este validă.');
  });
  it('convertește end exclusiv în pana inclusiv, inclusiv peste DST', () => {
    expect(
      calendarRange(new Date('2026-10-25T21:00:00Z'), new Date('2026-11-01T22:00:00Z')),
    ).toEqual({ de: '2026-10-25', pana: '2026-11-01' });
    expect(
      calendarRange(new Date('2026-03-26T22:00:00Z'), new Date('2026-03-29T21:00:00Z')),
    ).toEqual({ de: '2026-03-27', pana: '2026-03-29' });
    expect(clinicDay(new Date('2026-11-09T22:30:00Z'))).toBe('2026-11-10');
  });
});
describe('Slot curent și referințe active', () => {
  it('BR-12/BR-14: metadatele păstrează programarea istorică și referințele originale; orice mutare schimbă contextul', () => {
    const values = {
      medicId: 2,
      data: '2026-11-10',
      dataOra: appointment.dataOra,
      durataMin: '30',
    };
    expect(hasSchedulingChanges(appointment, values)).toBe(false);
    expect(
      hasSchedulingChanges(appointment, { ...values, dataOra: '2026-11-10T09:00:00+02:00' }),
    ).toBe(false);
    expect(hasSchedulingChanges(appointment, { ...values, medicId: 3 })).toBe(true);
    expect(hasSchedulingChanges(appointment, { ...values, data: '2026-11-11' })).toBe(true);
    expect(hasSchedulingChanges(appointment, { ...values, dataOra: '2026-11-10T07:15:00Z' })).toBe(
      true,
    );
    expect(hasSchedulingChanges(appointment, { ...values, durataMin: '45' })).toBe(true);
    expect(hasSchedulingChanges(appointment, { ...values, dataOra: null })).toBe(true);
    expect(hasSchedulingChanges(undefined, values)).toBe(true);
    expect(programareUpdateBody(appointment, { ...values, motiv: ' Control istoric ' })).toEqual({
      motiv: 'Control istoric',
    });
    expect(
      programareUpdateBody(appointment, { ...values, durataMin: '45', motiv: 'Control' }),
    ).toEqual({
      medicId: 2,
      dataOra: appointment.dataOra,
      durataMin: 45,
      motiv: 'Control',
    });
  });
  it('BR-13: reconstruiește ora 09:00 pentru extinderea 30→45 numai după încărcarea programărilor zilei', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-10T06:00:00Z'));
    expect(availableSlots([], appointment, 2, '2026-11-10', 45)).toEqual([]);
    const slots = availableSlots([], appointment, 2, '2026-11-10', 45, [appointment]);
    expect(slots).toContainEqual({
      start: appointment.dataOra,
      sfarsit: '2026-11-10T07:45:00.000Z',
    });
    expect(slots).toContainEqual({
      start: '2026-11-10T07:15:00.000Z',
      sfarsit: '2026-11-10T08:00:00.000Z',
    });
  });
  it('BR-13: nu reconstruiește extinderea dacă se suprapune altei programări active', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-10T06:00:00Z'));
    const other = {
      ...appointment,
      id: 9,
      dataOra: '2026-11-10T07:30:00Z',
      dataOraSfarsit: '2026-11-10T08:00:00Z',
    };
    expect(availableSlots([], appointment, 2, '2026-11-10', 45, [appointment, other])).toEqual([]);
    expect(
      availableSlots([], appointment, 2, '2026-11-10', 45, [
        appointment,
        { ...other, status: 'efectuata' },
      ]),
    ).toEqual([]);
    expect(
      availableSlots([], appointment, 2, '2026-11-10', 45, [
        appointment,
        { ...other, status: 'anulata' },
      ]),
    ).toHaveLength(2);
    const adjacent = { ...other, dataOra: '2026-11-10T07:45:00Z' };
    expect(availableSlots([], appointment, 2, '2026-11-10', 45, [appointment, adjacent])).toEqual([
      { start: appointment.dataOra, sfarsit: '2026-11-10T07:45:00.000Z' },
    ]);
  });
  it('include slotul curent la editare chiar dacă endpoint-ul îl consideră ocupat', () => {
    const slots = availableSlots([], appointment, 2, '2026-11-10', 30);
    expect(slots).toEqual([{ start: appointment.dataOra, sfarsit: appointment.dataOraSfarsit }]);
    expect(availableSlots(slots, appointment, 2, '2026-11-10', 30)).toHaveLength(1);
  });
  describe('BR-06: istoric inclusiv pentru medici inactivi', () => {
    it('nu filtrează implicit pe activi și nu ascunde istoricul dacă nu există medici activi', () => {
      expect(calendarMedicFilter([2, 3], null)).toBeUndefined();
      expect(calendarMedicFilter([], null)).toBeUndefined();
      expect(calendarMedicFilter([], [])).toBeUndefined();
      expect(calendarMedicFilter([2, 3], ['2', '3'])).toBeUndefined();
    });
    it('filtrează subsetul explicit și distinge lipsa selecției de lipsa medicilor activi', () => {
      expect(calendarMedicFilter([2, 3], ['3'])).toEqual([3]);
      expect(calendarMedicFilter([2, 3], [])).toEqual([]);
      expect(calendarMedicFilter([2, 3], ['99'])).toEqual([]);
    });
  });
  it('nu injectează slotul curent pentru alt medic/zi/durată sau un status final', () => {
    expect(availableSlots([], appointment, 3, '2026-11-10', 30)).toEqual([]);
    expect(availableSlots([], appointment, 2, '2026-11-11', 30)).toEqual([]);
    expect(availableSlots([], appointment, 2, '2026-11-10', 60)).toEqual([]);
    expect(availableSlots([], { ...appointment, status: 'anulata' }, 2, '2026-11-10', 30)).toEqual(
      [],
    );
  });
  it('normalizează ISO și sortează orele înaintea selectului', () => {
    expect(
      availableSlots(
        [{ start: '2026-11-10T09:00:00+02:00', sfarsit: '2026-11-10T09:30:00+02:00' }],
        appointment,
        2,
        '2026-11-10',
        30,
      ),
    ).toHaveLength(1);
  });
  it('BR-14: refuză referințele inactive cunoscute fără a inventa câmpuri pe DTO', () => {
    expect(isInactiveSelection({ animalActive: false, medicId: 2 })).toBe(true);
    expect(isInactiveSelection({ ownerActive: false, medicId: 2 })).toBe(true);
    expect(isInactiveSelection({ medicId: 2, activeMedicIds: [3] })).toBe(true);
    expect(isInactiveSelection({ animalActive: true, medicId: 2, activeMedicIds: [2] })).toBe(
      false,
    );
    expect(ACTIVE_MESSAGE).toBe('Animalul sau medicul selectat este inactiv.');
  });
});
describe('ACL și statusuri', () => {
  it.each(['admin', 'receptie'] as const)(
    'BR-15/BR-16: %s editează doar programata și marchează neprezentat doar după început',
    (role) => {
      expect(canManageProgramari(role)).toBe(true);
      expect(canEditProgramare(role, appointment)).toBe(true);
      expect(canMarkAbsent(role, appointment, new Date(appointment.dataOra))).toBe(false);
      expect(canMarkAbsent(role, appointment, new Date('2026-11-10T07:00:01Z'))).toBe(true);
      for (const status of ['efectuata', 'anulata', 'neprezentat'] as StatusProgramare[]) {
        expect(canEditProgramare(role, { ...appointment, status })).toBe(false);
        expect(canMarkAbsent(role, { ...appointment, status })).toBe(false);
      }
    },
  );
  it('BR-16: medicul nu poate crea, edita, muta sau schimba statusul', () => {
    expect(canManageProgramari('medic')).toBe(false);
    expect(canEditProgramare('medic', appointment)).toBe(false);
    expect(canMarkAbsent('medic', appointment, new Date('2026-11-11'))).toBe(false);
    expect(canManageProgramari(undefined)).toBe(false);
  });
});
describe('Drag/drop și resize: confirmare sau revert', () => {
  it.each(['renunțare', 'buton închidere', 'Escape', 'click exterior', 'demontare'])(
    'BR-16: %s revine exact o dată și nu salvează',
    async () => {
      const revert = vi.fn();
      const save = vi.fn();
      const change = revertibleChange(revert);
      change.cancel();
      change.cancel();
      expect(await change.confirm(save)).toBe(false);
      expect(revert).toHaveBeenCalledTimes(1);
      expect(save).not.toHaveBeenCalled();
    },
  );
  it('persistă doar după confirmare, fără revert după succes', async () => {
    const revert = vi.fn();
    const save = vi.fn().mockResolvedValue(appointment);
    const change = revertibleChange(revert);
    expect(save).not.toHaveBeenCalled();
    expect(await change.confirm(save)).toBe(true);
    change.cancel();
    expect(save).toHaveBeenCalledTimes(1);
    expect(revert).not.toHaveBeenCalled();
  });
  it('nu trimite două PATCH-uri dacă confirmarea este apăsată repetat', async () => {
    const save = vi.fn().mockResolvedValue(appointment);
    const change = revertibleChange(vi.fn());
    await Promise.all([change.confirm(save), change.confirm(save)]);
    expect(save).toHaveBeenCalledTimes(1);
  });
  it.each([400, 403, 409, 500, undefined])(
    'BR-10/BR-13: eroarea %s este propagată, cu revert, fără fallback succes',
    async (status) => {
      const error = { response: { status }, message: 'Refuzat' };
      const revert = vi.fn();
      const change = revertibleChange(revert);
      await expect(change.confirm(vi.fn().mockRejectedValue(error))).rejects.toBe(error);
      change.cancel();
      expect(revert).toHaveBeenCalledTimes(1);
    },
  );
});
