import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { Paginated, ProprietarDetaliuDto, ProprietarDto } from '@vetcare/shared';
import { api } from '../../api/client';
import { readCatalogParams } from '../medici/catalog';

export const ownerSorts = ['nume', 'creatLa', 'nrAnimale'] as const;
export const readProprietariParams = (search: URLSearchParams) =>
  readCatalogParams(search, ownerSorts);
export type ProprietariParams = ReturnType<typeof readProprietariParams>;
export type CreateProprietarBody = Pick<
  ProprietarDto,
  'nume' | 'prenume' | 'telefon' | 'email' | 'adresa' | 'observatii'
>;
export type UpdateProprietarBody = Partial<CreateProprietarBody> & { activ?: boolean };
export const ownerKeys = {
  all: ['proprietari'] as const,
  list: (params: ProprietariParams) => ['proprietari', 'list', params] as const,
  detail: (id: number | null) => ['proprietari', 'detail', id] as const,
};
export const patientInvalidations = ['proprietari', 'animale', 'rapoarte'] as const;
export async function invalidatePatients(client: QueryClient) {
  await Promise.all(
    patientInvalidations.map((resource) => client.invalidateQueries({ queryKey: [resource] })),
  );
}
export const useProprietari = (params: ProprietariParams) =>
  useQuery({
    queryKey: ownerKeys.list(params),
    queryFn: async () => (await api.get<Paginated<ProprietarDto>>('/proprietari', { params })).data,
  });
export const useProprietar = (id: number | null) =>
  useQuery({
    queryKey: ownerKeys.detail(id),
    queryFn: async () => (await api.get<ProprietarDetaliuDto>(`/proprietari/${id}`)).data,
    enabled: id !== null,
  });
export function useSaveProprietar() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (
      input: { id: number; body: UpdateProprietarBody } | { body: CreateProprietarBody },
    ) =>
      'id' in input
        ? (await api.patch<ProprietarDto>(`/proprietari/${input.id}`, input.body)).data
        : (await api.post<ProprietarDto>('/proprietari', input.body)).data,
    onSuccess: () => invalidatePatients(client),
  });
}
export function useDeleteProprietar() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/proprietari/${id}`);
    },
    onSuccess: () => invalidatePatients(client),
  });
}
