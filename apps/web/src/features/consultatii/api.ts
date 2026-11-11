import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { ConsultatieDto, ConsultatieListItemDto, Paginated } from '@vetcare/shared';
import { api } from '../../api/client';

export const consultatieKeys = {
  detail: (id: number) => ['consultatii', 'detail', id] as const,
  list: (params: object) => ['consultatii', 'list', params] as const,
};
export const clinicalInvalidations = [
  'consultatii',
  'programari',
  'medicamente',
  'vaccinari',
  'rapoarte',
  'facturi',
] as const;
export async function invalidateClinical(client: QueryClient) {
  await Promise.all(
    clinicalInvalidations.map((key) => client.invalidateQueries({ queryKey: [key] })),
  );
}
export const consultatieQuery = (id: number) => ({
  queryKey: consultatieKeys.detail(id),
  queryFn: async () => (await api.get<ConsultatieDto>(`/consultatii/${id}`)).data,
});
export function useConsultatii(params: object) {
  return useQuery({
    queryKey: consultatieKeys.list(params),
    queryFn: async () =>
      (await api.get<Paginated<ConsultatieListItemDto>>('/consultatii', { params })).data,
  });
}
export type ClinicalPatch = Partial<
  Pick<ConsultatieDto, 'greutateKg' | 'temperatura' | 'anamneza' | 'diagnostic' | 'recomandari'>
>;
export async function saveClinical(id: number, body: ClinicalPatch, client: QueryClient) {
  await api.patch<ConsultatieDto>(`/consultatii/${id}`, body);
  await invalidateClinical(client);
}
export function useConsultatieMutation(id?: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      method = 'post',
      path = '',
      body,
    }: {
      method?: 'post' | 'patch' | 'delete';
      path?: string;
      body?: unknown;
    }) =>
      (
        await api.request<ConsultatieDto>({
          method,
          url: `/consultatii${id === undefined ? '' : `/${id}`}${path}`,
          data: body,
        })
      ).data,
    onSuccess: async (data) => {
      client.setQueryData(consultatieKeys.detail(data.id), data);
      await invalidateClinical(client);
    },
  });
}
