import type { ConsultatieDto, Rol } from '@vetcare/shared';
import { calendarDay, clinicNow, dayjs } from '../../utils/dates';
import { readCatalogParams } from '../medici/catalog';
import { positiveId } from '../proprietari/common';

export const consultationSorts = ['dataOra'] as const;
export const vaccinationSorts = ['dataAdministrarii', 'dataRapel'] as const;
export const canCreateConsultatie = (rol: Rol | undefined) => rol === 'admin' || rol === 'medic';
export const canReopen = (
  dto: Pick<ConsultatieDto, 'inchisa' | 'facturaActiva' | 'medic'>,
  rol: Rol | undefined,
  medicId: number | null | undefined,
) =>
  dto.inchisa &&
  !dto.facturaActiva &&
  (rol === 'admin' || (rol === 'medic' && medicId === dto.medic.id));
export function validScale(value: number, scale: number) {
  return Number.isFinite(value) && (String(value).split('.')[1]?.length ?? 0) <= scale;
}
export const validDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && dayjs(value, 'YYYY-MM-DD', true).isValid();
export interface ClinicalParams {
  page: number;
  pageSize: number;
  sort: string;
  order: 'asc' | 'desc';
  search: string;
  de?: string;
  pana?: string;
  animalId?: number;
  medicId?: number;
  inchisa?: 'true' | 'false';
  facturata?: 'true' | 'false';
  medicamentId?: number;
  externa?: 'true' | 'false';
}
export function readClinicalParams(search: URLSearchParams, vaccination = false): ClinicalParams {
  const base = readCatalogParams(search, vaccination ? vaccinationSorts : consultationSorts);
  const de = search.get('de');
  const pana = search.get('pana');
  const flag = (key: string) => {
    const raw = search.get(key);
    return raw === 'true' || raw === 'false' ? raw : undefined;
  };
  const result: ClinicalParams = {
    page: base.page,
    pageSize: base.pageSize,
    sort: base.sort,
    search: base.search,
    order: search.get('order') === 'asc' ? 'asc' : 'desc',
    de:
      de === ''
        ? undefined
        : de && validDate(de)
          ? de
          : calendarDay().subtract(29, 'day').format('YYYY-MM-DD'),
    pana:
      pana === '' ? undefined : pana && validDate(pana) ? pana : clinicNow().format('YYYY-MM-DD'),
    animalId: positiveId(search.get('animalId')) ?? undefined,
  };
  if (vaccination) {
    result.medicamentId = positiveId(search.get('medicamentId')) ?? undefined;
    result.externa = flag('externa');
  } else {
    result.medicId = positiveId(search.get('medicId')) ?? undefined;
    result.inchisa = flag('inchisa');
    result.facturata = flag('facturata');
  }
  return result;
}
export const BR32_MESSAGE = 'Data rapelului trebuie să fie după data administrării.';
export const BR34_MESSAGE = 'Adăugați și serviciul de vaccinare, ca să fie facturat.';
export const CLOSE_MESSAGE =
  'Completați diagnosticul și adăugați cel puțin un serviciu înainte de închidere.';
export function activeVaccinations<
  T extends {
    id: number;
    medicamentId: number;
    dataAdministrarii: string;
    dataRapel: string | null;
  },
>(items: T[], today: string) {
  const latest = new Map<number, T>();
  const ordered = [...items].sort(
    (a, b) => b.dataAdministrarii.localeCompare(a.dataAdministrarii) || b.id - a.id,
  );
  for (const item of ordered)
    if (!latest.has(item.medicamentId)) latest.set(item.medicamentId, item);
  return [...latest.values()]
    .filter((item) => item.dataRapel !== null && item.dataRapel >= today)
    .sort((a, b) => (a.dataRapel ?? '').localeCompare(b.dataRapel ?? ''));
}
export const readonlyReason = (dto: Pick<ConsultatieDto, 'inchisa' | 'poateModifica'>) =>
  dto.poateModifica
    ? null
    : dto.inchisa
      ? 'Consultația este închisă.'
      : 'Consultația aparține altui medic.';
export const canSeeAppointment = (
  dto: Pick<ConsultatieDto, 'programareId' | 'medic'>,
  rol: Rol | undefined,
  medicId: number | null | undefined,
) => dto.programareId !== null && (rol !== 'medic' || medicId === dto.medic.id);
