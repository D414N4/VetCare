import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MedicamentDto, Paginated, StareStoc } from '@vetcare/shared';
import { api } from './client';
import { queryKeys } from './query-keys';

export interface MedicamenteParams {
  page: number;
  pageSize: number;
  sort: 'denumire' | 'stocCurent' | 'pretUnitar';
  order: 'asc' | 'desc';
  search: string;
  activ: 'true' | 'false' | 'toate';
  esteVaccin?: 'true' | 'false';
  stareStoc?: StareStoc;
}
export interface CreateMedicamentBody {
  denumire: string;
  forma: string | null;
  unitateMasura: string;
  pretUnitar: number;
  stocMinim: number;
  stocCurent: number;
  esteVaccin: boolean;
}
export type UpdateMedicamentBody = Partial<Omit<CreateMedicamentBody, 'stocCurent'>> & {
  activ?: boolean;
};
export const listMedicamente = async (params: MedicamenteParams) =>
  (await api.get<Paginated<MedicamentDto>>('/medicamente', { params })).data;
export const createMedicament = async (body: CreateMedicamentBody) =>
  (await api.post<MedicamentDto>('/medicamente', body)).data;
export const updateMedicament = async (id: number, body: UpdateMedicamentBody) =>
  (await api.patch<MedicamentDto>(`/medicamente/${id}`, body)).data;
export const intrareStoc = async (id: number, cantitate: number) =>
  (await api.post<MedicamentDto>(`/medicamente/${id}/intrare-stoc`, { cantitate })).data;
export const ajustareStoc = async (id: number, stocNou: number, motiv: string) =>
  (await api.post<MedicamentDto>(`/medicamente/${id}/ajustare-stoc`, { stocNou, motiv })).data;
export const useMedicamente = (params: MedicamenteParams) =>
  useQuery({
    queryKey: queryKeys.medicamente.list(params),
    queryFn: () => listMedicamente(params),
  });
export const criticalStockParams: MedicamenteParams = {
  page: 1,
  pageSize: 1,
  sort: 'denumire',
  order: 'asc',
  search: '',
  activ: 'true',
  stareStoc: 'critic',
};
export function useSaveMedicament() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (
      input: { id: number; body: UpdateMedicamentBody } | { body: CreateMedicamentBody },
    ) => ('id' in input ? updateMedicament(input.id, input.body) : createMedicament(input.body)),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.medicamente.all }),
        client.invalidateQueries({ queryKey: ['rapoarte'] }),
      ]),
  });
}
export function useStockMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (
      input: { id: number; cantitate: number } | { id: number; stocNou: number; motiv: string },
    ) =>
      'cantitate' in input
        ? intrareStoc(input.id, input.cantitate)
        : ajustareStoc(input.id, input.stocNou, input.motiv),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.medicamente.all }),
        client.invalidateQueries({ queryKey: ['rapoarte'] }),
      ]),
  });
}
