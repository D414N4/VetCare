import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ConsultatieDto } from '@vetcare/shared';
import { Autosave } from './autosave';
import {
  activeVaccinations,
  BR34_MESSAGE,
  canReopen,
  canSeeAppointment,
  readClinicalParams,
  readonlyReason,
} from './common';
import { clinicalBody, validateClinical, type ClinicalValues } from './ClinicalExam';
import { quantityToCommit, validServiceQuantity } from './ClinicalLines';
import { emergencyBody } from './UrgentaModal';
import { prescriptionErrors, type PrescriptieValues } from './PrescriptieModal';
import { validateAdministration, validateRapel } from '../vaccinari/VaccinareForm';
import { rapelStatus } from '../vaccinari/VaccinariPage';

const values: ClinicalValues = {
  greutateKg: '',
  temperatura: '',
  anamneza: '',
  diagnostic: '',
  recomandari: '',
};
const medic = { id: 2, nume: 'Popescu', prenume: 'Ana' };

afterEach(() => {
  vi.useRealTimers();
});

describe('Autosave examen clinic', () => {
  it('salvează automat la 2 secunde după ultima modificare', async () => {
    vi.useFakeTimers();
    const save = vi.fn().mockResolvedValue(undefined);
    const autosave = new Autosave(
      values,
      save,
      () => true,
      () => undefined,
    );
    autosave.update({ ...values, diagnostic: 'O' });
    await vi.advanceTimersByTimeAsync(1000);
    autosave.update({ ...values, diagnostic: 'Otită' });
    await vi.advanceTimersByTimeAsync(1999);
    expect(save).not.toHaveBeenCalled();
    expect(autosave.getStatus()).toBe('Nesalvat');
    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledWith({ diagnostic: 'Otită' });
    await vi.runAllTimersAsync();
    expect(autosave.getStatus()).toBe('Salvat');
    expect(autosave.dirty).toBe(false);
  });

  it('nu pierde editările făcute cât timp un PATCH este în zbor', async () => {
    let release: () => void = () => undefined;
    const save = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            release = resolve;
          }),
      )
      .mockResolvedValue(undefined);
    const autosave = new Autosave(
      values,
      save,
      () => true,
      () => undefined,
    );
    autosave.update({ ...values, diagnostic: 'Otită' });
    const first = autosave.flush();
    autosave.update({ ...values, diagnostic: 'Otită externă', recomandari: 'Control' });
    expect(autosave.getStatus()).toBe('Se salvează…');
    release();
    await expect(first).resolves.toBe(true);
    expect(save).toHaveBeenNthCalledWith(1, { diagnostic: 'Otită' });
    expect(save).toHaveBeenNthCalledWith(2, {
      diagnostic: 'Otită externă',
      recomandari: 'Control',
    });
    expect(autosave.dirty).toBe(false);
  });

  it('păstrează starea „Nesalvat” la eroare sau validare picată', async () => {
    const onError = vi.fn();
    const failing = new Autosave(
      values,
      vi.fn().mockRejectedValue(new Error('x')),
      () => true,
      onError,
    );
    failing.update({ ...values, anamneza: 'A' });
    await expect(failing.flush()).resolves.toBe(false);
    expect(failing.getStatus()).toBe('Nesalvat');
    expect(onError).toHaveBeenCalled();
    const invalid = new Autosave(
      values,
      vi.fn(),
      () => false,
      () => undefined,
    );
    invalid.update({ ...values, temperatura: 50 });
    await expect(invalid.flush()).resolves.toBe(false);
    expect(invalid.getStatus()).toBe('Nesalvat');
  });

  it('validează intervalele clinice și trimite null pentru câmpurile golite', () => {
    expect(validateClinical({ ...values, greutateKg: 0, temperatura: 45.5 })).toEqual({
      greutateKg: 'Greutatea trebuie să fie între 0,01 și 200 kg (maximum 2 zecimale).',
      temperatura: 'Temperatura trebuie să fie între 30 și 45 °C (maximum o zecimală).',
    });
    expect(validateClinical({ ...values, greutateKg: 12.35, temperatura: 38.5 })).toEqual({});
    expect(clinicalBody({ greutateKg: '', diagnostic: '  ' })).toEqual({
      greutateKg: null,
      diagnostic: null,
    });
  });
});

describe('Reguli M7/M8 în interfață', () => {
  it('BR-24: consultația fără drept de modificare este doar pentru citire, cu motivul corect', () => {
    expect(readonlyReason({ inchisa: true, poateModifica: false })).toBe(
      'Consultația este închisă.',
    );
    expect(readonlyReason({ inchisa: false, poateModifica: false })).toBe(
      'Consultația aparține altui medic.',
    );
    expect(readonlyReason({ inchisa: false, poateModifica: true })).toBeNull();
  });

  it('BR-26: redeschiderea doar pentru consultații închise fără factură activă, de admin sau medicul ei', () => {
    const dto: Pick<ConsultatieDto, 'inchisa' | 'facturaActiva' | 'medic'> = {
      inchisa: true,
      facturaActiva: null,
      medic,
    };
    expect(canReopen(dto, 'admin', null)).toBe(true);
    expect(canReopen(dto, 'medic', 2)).toBe(true);
    expect(canReopen(dto, 'medic', 3)).toBe(false);
    expect(canReopen(dto, 'receptie', null)).toBe(false);
    expect(
      canReopen(
        { ...dto, facturaActiva: { id: 1, numar: 'VC-2026-000001', status: 'emisa', total: 10 } },
        'admin',
        null,
      ),
    ).toBe(false);
    expect(canReopen({ ...dto, inchisa: false }, 'admin', null)).toBe(false);
  });

  it('nu cere programarea altui medic pentru rolul medic', () => {
    expect(canSeeAppointment({ programareId: 5, medic }, 'medic', 3)).toBe(false);
    expect(canSeeAppointment({ programareId: 5, medic }, 'medic', 2)).toBe(true);
    expect(canSeeAppointment({ programareId: null, medic }, 'admin', null)).toBe(false);
  });

  it('BR-21: medicul își creează urgența fără medicId, adminul îl trimite', () => {
    expect(emergencyBody(4, 2, 'medic')).toEqual({ animalId: 4 });
    expect(emergencyBody(4, 2, 'admin')).toEqual({ animalId: 4, medicId: 2 });
  });

  it('BR-27: cantitatea serviciului este întreagă între 1 și 99', () => {
    expect(validServiceQuantity(1)).toBe(true);
    expect(validServiceQuantity(99)).toBe(true);
    expect(validServiceQuantity(0)).toBe(false);
    expect(validServiceQuantity(1.5)).toBe(false);
    expect(validServiceQuantity(100)).toBe(false);
  });

  it('BR-27: cantitatea se salvează o singură dată, doar valoarea finală validă și schimbată', () => {
    expect(quantityToCommit(15, 12)).toBe(15);
    expect(quantityToCommit(12, 12)).toBeNull();
    expect(quantityToCommit('', 12)).toBeNull();
    expect(quantityToCommit(100, 12)).toBeNull();
  });

  it('BR-29/BR-30: prescripția eliberată nu depășește stocul și nu acceptă vaccinuri', () => {
    const base: PrescriptieValues = {
      medicamentId: 1,
      cantitate: 11,
      doza: '1 cp pe zi',
      durataZile: '',
      instructiuni: '',
      eliberat: true,
    };
    const option = {
      id: 1,
      eticheta: 'Amoxicilină',
      unitateMasura: 'cp',
      pretUnitar: 2,
      stocCurent: 10,
      esteVaccin: false,
    };
    expect(prescriptionErrors(base, option).cantitate).toBe(
      'Stoc insuficient pentru Amoxicilină: disponibil 10 cp.',
    );
    expect(prescriptionErrors({ ...base, eliberat: false }, option)).toEqual({});
    expect(prescriptionErrors(base, { ...option, esteVaccin: true }).medicamentId).toBe(
      'Vaccinurile se înregistrează în secțiunea Vaccinări.',
    );
  });

  it('BR-32: data rapelului trebuie să fie după data administrării', () => {
    expect(validateRapel('2026-11-10', '2026-11-10')).toBe(
      'Data rapelului trebuie să fie după data administrării.',
    );
    expect(validateRapel('2026-11-11', '2026-11-10')).toBeNull();
    expect(validateRapel(null, '2026-11-10')).toBeNull();
  });

  it('BR-33: vaccinarea externă nu poate avea data administrării în viitor', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-10T10:00:00Z'));
    expect(validateAdministration('2026-11-11')).toBe(
      'Data administrării trebuie să fie cel mult azi.',
    );
    expect(validateAdministration('2026-11-10')).toBeNull();
  });

  it('BR-34: avertismentul de facturare a vaccinării are textul exact', () => {
    expect(BR34_MESSAGE).toBe('Adăugați și serviciul de vaccinare, ca să fie facturat.');
  });

  it('vaccinările active folosesc ultima administrare per vaccin și doar rapelurile viitoare', () => {
    const rows = [
      { id: 1, medicamentId: 10, dataAdministrarii: '2025-01-01', dataRapel: '2027-01-01' },
      { id: 2, medicamentId: 10, dataAdministrarii: '2026-01-01', dataRapel: null },
      { id: 3, medicamentId: 11, dataAdministrarii: '2026-02-01', dataRapel: '2026-12-01' },
      { id: 4, medicamentId: 12, dataAdministrarii: '2026-02-01', dataRapel: '2026-10-01' },
      { id: 5, medicamentId: 11, dataAdministrarii: '2026-02-01', dataRapel: '2026-11-20' },
    ];
    expect(activeVaccinations(rows, '2026-11-10').map((row) => row.id)).toEqual([5]);
  });

  it('statusul rapelului și filtrele implicite de 30 de zile', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-10T10:00:00Z'));
    expect(rapelStatus('2026-11-09')).toBe('restant');
    expect(rapelStatus('2026-12-10')).toBe('curand');
    expect(rapelStatus('2026-12-11')).toBe('valabil');
    expect(rapelStatus(null)).toBe('fara');
    const params = readClinicalParams(new URLSearchParams('medicId=toate&inchisa=true'));
    expect(params).toMatchObject({
      de: '2026-10-12',
      pana: '2026-11-10',
      inchisa: 'true',
      sort: 'dataOra',
      order: 'desc',
    });
    expect(params.medicId).toBeUndefined();
    expect(readClinicalParams(new URLSearchParams('de=&pana='), true)).toMatchObject({
      de: undefined,
      pana: undefined,
    });
  });
});
