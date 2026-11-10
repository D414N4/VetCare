import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CategorieServiciu, Paginated, ServiciuDto } from '@vetcare/shared';
import { api } from './client';
import { queryKeys } from './query-keys';

export interface ServiciiParams {
  page: number;
  pageSize: number;
  sort: 'denumire' | 'categorie' | 'pret';
  order: 'asc' | 'desc';
  search: string;
  activ: 'true' | 'false' | 'toate';
  categorie?: CategorieServiciu;
}
export interface CreateServiciuBody {
  denumire: string;
  categorie: CategorieServiciu;
  pret: number;
  durataMin: number;
}
export type UpdateServiciuBody = Partial<CreateServiciuBody> & { activ?: boolean };
export const listServicii = async (params: ServiciiParams) =>
  (await api.get<Paginated<ServiciuDto>>('/servicii', { params })).data;
export const createServiciu = async (body: CreateServiciuBody) =>
  (await api.post<ServiciuDto>('/servicii', body)).data;
export const updateServiciu = async (id: number, body: UpdateServiciuBody) =>
  (await api.patch<ServiciuDto>(`/servicii/${id}`, body)).data;
export const useServicii = (params: ServiciiParams) =>
  useQuery({ queryKey: queryKeys.servicii.list(params), queryFn: () => listServicii(params) });
export function useSaveServiciu() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: number; body: UpdateServiciuBody } | { body: CreateServiciuBody }) =>
      'id' in input ? updateServiciu(input.id, input.body) : createServiciu(input.body),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.servicii.all }),
        client.invalidateQueries({ queryKey: ['rapoarte'] }),
      ]),
  });
}
