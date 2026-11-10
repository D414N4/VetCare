import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MedicDto, Paginated } from '@vetcare/shared';
import { api } from './client';
import { queryKeys } from './query-keys';

export interface MediciParams {
  page: number;
  pageSize: number;
  sort: 'nume' | 'specializare';
  order: 'asc' | 'desc';
  search: string;
  activ: 'true' | 'false' | 'toate';
}
export interface CreateMedicBody {
  nume: string;
  prenume: string;
  specializare: string | null;
  telefon: string | null;
  email: string | null;
}
export type UpdateMedicBody = Partial<CreateMedicBody> & { activ?: boolean };
export const listMedici = async (params: MediciParams) =>
  (await api.get<Paginated<MedicDto>>('/medici', { params })).data;
export const createMedic = async (body: CreateMedicBody) =>
  (await api.post<MedicDto>('/medici', body)).data;
export const updateMedic = async (id: number, body: UpdateMedicBody) =>
  (await api.patch<MedicDto>(`/medici/${id}`, body)).data;
export const useMedici = (params: MediciParams) =>
  useQuery({ queryKey: queryKeys.medici.list(params), queryFn: () => listMedici(params) });
export function useSaveMedic() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: number; body: UpdateMedicBody } | { body: CreateMedicBody }) =>
      'id' in input ? updateMedic(input.id, input.body) : createMedic(input.body),
    onSuccess: async (_data, input) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.medici.all }),
        client.invalidateQueries({ queryKey: ['rapoarte'] }),
        ...('id' in input && input.body.activ === false
          ? [client.invalidateQueries({ queryKey: queryKeys.utilizatori.all })]
          : []),
      ]);
    },
  });
}
