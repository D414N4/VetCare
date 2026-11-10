import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Paginated, Rol, UtilizatorDto } from '@vetcare/shared';
import { api } from './client';
import { queryKeys } from './query-keys';

export interface UtilizatoriParams {
  page: number;
  pageSize: number;
  sort: 'numeComplet' | 'email' | 'rol' | 'creatLa';
  order: 'asc' | 'desc';
  search: string;
  activ: 'true' | 'false' | 'toate';
  rol?: Rol;
}
export interface CreateUtilizatorBody {
  email: string;
  numeComplet: string;
  rol: Rol;
  medicId?: number;
  parola: string;
}
export type UpdateUtilizatorBody = Partial<Omit<CreateUtilizatorBody, 'parola' | 'medicId'>> & {
  activ?: boolean;
  medicId?: number | null;
};
export const listUtilizatori = async (params: UtilizatoriParams) =>
  (await api.get<Paginated<UtilizatorDto>>('/utilizatori', { params })).data;
export const createUtilizator = async (body: CreateUtilizatorBody) =>
  (await api.post<UtilizatorDto>('/utilizatori', body)).data;
export const updateUtilizator = async (id: number, body: UpdateUtilizatorBody) =>
  (await api.patch<UtilizatorDto>(`/utilizatori/${id}`, body)).data;
export const resetPassword = async (id: number, parolaNoua: string) => {
  await api.post(`/utilizatori/${id}/reseteaza-parola`, { parolaNoua });
};
export const useUtilizatori = (params: UtilizatoriParams) =>
  useQuery({
    queryKey: queryKeys.utilizatori.list(params),
    queryFn: () => listUtilizatori(params),
  });
export function useSaveUtilizator() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (
      input: { id: number; body: UpdateUtilizatorBody } | { body: CreateUtilizatorBody },
    ) => ('id' in input ? updateUtilizator(input.id, input.body) : createUtilizator(input.body)),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.utilizatori.all }),
  });
}
