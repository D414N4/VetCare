import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SpecieDto } from '@vetcare/shared';
import { api } from './client';
import { queryKeys } from './query-keys';

export const listSpecii = async () => (await api.get<SpecieDto[]>('/specii')).data;
export const createSpecie = async (body: { denumire: string }) =>
  (await api.post<SpecieDto>('/specii', body)).data;
export const updateSpecie = async (id: number, body: { denumire: string }) =>
  (await api.patch<SpecieDto>(`/specii/${id}`, body)).data;
export const deleteSpecie = async (id: number) => {
  await api.delete(`/specii/${id}`);
};
export const useSpecii = () => useQuery({ queryKey: queryKeys.specii.all, queryFn: listSpecii });
export function useSaveSpecie() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id?: number; denumire: string } | { deleteId: number }) =>
      'deleteId' in input
        ? deleteSpecie(input.deleteId)
        : input.id !== undefined
          ? updateSpecie(input.id, { denumire: input.denumire })
          : createSpecie({ denumire: input.denumire }),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.specii.all }),
        client.invalidateQueries({ queryKey: ['rapoarte'] }),
      ]),
  });
}
