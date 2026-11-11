import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type {
  FisaPacientDto,
  IncasariDto,
  OcupareDto,
  RapeluriDto,
  SpeciiRaportDto,
  StareStoc,
  StocRaportDto,
} from '@vetcare/shared';
import { api } from '../../api/client';
import { clinicNow } from '../../utils/dates';
import { filenameFromDisposition, saveBlob } from '../../utils/download';
import { readBlobError } from '../facturi/api';

export interface PeriodParams {
  de?: string;
  pana?: string;
}
export interface RapeluriParams {
  zile: number;
  includeRestante: boolean;
  specieId?: number;
  medicamentId?: number;
}
export interface OcupareParams extends PeriodParams {
  medicId?: number[];
}
export interface StocParams extends PeriodParams {
  stareStoc?: StareStoc;
  esteVaccin?: boolean;
}

/** Toate cheile încep cu `rapoarte`, invalidat de mutații (docs/UI.md §3.3). */
export const raportKeys = {
  all: ['rapoarte'] as const,
  fisa: (animalId: number) => ['rapoarte', 'fisa-pacient', animalId] as const,
  rapeluri: (params: RapeluriParams) => ['rapoarte', 'rapeluri', params] as const,
  incasari: (params: PeriodParams) => ['rapoarte', 'incasari', params] as const,
  ocupare: (params: OcupareParams) => ['rapoarte', 'ocupare', params] as const,
  stoc: (params: StocParams) => ['rapoarte', 'stoc', params] as const,
  specii: (params: PeriodParams) => ['rapoarte', 'specii', params] as const,
};

export function periodSearch({ de, pana }: PeriodParams) {
  const search = new URLSearchParams();
  if (de) search.set('de', de);
  if (pana) search.set('pana', pana);
  return search;
}
export function rapeluriSearch(params: RapeluriParams) {
  const search = new URLSearchParams({
    zile: String(params.zile),
    includeRestante: String(params.includeRestante),
  });
  if (params.specieId) search.set('specieId', String(params.specieId));
  if (params.medicamentId) search.set('medicamentId', String(params.medicamentId));
  return search;
}
/** `medicId` se trimite repetat (`medicId=1&medicId=2`), cum îl așteaptă API-ul. */
export function ocupareSearch(params: OcupareParams) {
  const search = periodSearch(params);
  params.medicId?.forEach((id) => search.append('medicId', String(id)));
  return search;
}
export function stocSearch(params: StocParams) {
  const search = periodSearch(params);
  if (params.stareStoc) search.set('stareStoc', params.stareStoc);
  if (params.esteVaccin !== undefined) search.set('esteVaccin', String(params.esteVaccin));
  return search;
}

const report = async <T>(path: string, params?: URLSearchParams) =>
  (await api.get<T>(`/rapoarte/${path}`, { params })).data;

export const useFisaPacient = (animalId: number | null) =>
  useQuery({
    queryKey: raportKeys.fisa(animalId ?? 0),
    queryFn: () => report<FisaPacientDto>(`fisa-pacient/${animalId}`),
    enabled: animalId !== null,
  });
export const useRapeluri = (params: RapeluriParams) =>
  useQuery({
    queryKey: raportKeys.rapeluri(params),
    queryFn: () => report<RapeluriDto>('rapeluri', rapeluriSearch(params)),
    placeholderData: keepPreviousData,
  });
export const useIncasari = (params: PeriodParams) =>
  useQuery({
    queryKey: raportKeys.incasari(params),
    queryFn: () => report<IncasariDto>('incasari', periodSearch(params)),
    placeholderData: keepPreviousData,
  });
export const useOcupare = (params: OcupareParams) =>
  useQuery({
    queryKey: raportKeys.ocupare(params),
    queryFn: () => report<OcupareDto>('ocupare', ocupareSearch(params)),
    placeholderData: keepPreviousData,
  });
export const useStocRaport = (params: StocParams) =>
  useQuery({
    queryKey: raportKeys.stoc(params),
    queryFn: () => report<StocRaportDto>('stoc', stocSearch(params)),
    placeholderData: keepPreviousData,
  });
export const useSpeciiRaport = (params: PeriodParams) =>
  useQuery({
    queryKey: raportKeys.specii(params),
    queryFn: () => report<SpeciiRaportDto>('specii', periodSearch(params)),
    placeholderData: keepPreviousData,
  });

/** Același nume ca pe server (`Fisa-<nume>-<azi>.pdf`), pentru cazul în care antetul lipsește. */
export function fisaPdfFilename(nume: string, today = clinicNow().format('YYYY-MM-DD')) {
  const part =
    nume
      .normalize('NFC')
      .replace(/[^\p{L}\p{N}_-]+/gu, '-')
      .replace(/^-+|-+$/g, '') || 'Pacient';
  return `Fisa-${part}-${today}.pdf`;
}
export async function downloadFisaPdf(animalId: number, nume: string) {
  const response = await api
    .get<Blob>(`/rapoarte/fisa-pacient/${animalId}/pdf`, { responseType: 'blob' })
    .catch(readBlobError);
  saveBlob(
    response.data,
    filenameFromDisposition(response.headers['content-disposition']) ?? fisaPdfFilename(nume),
  );
}
