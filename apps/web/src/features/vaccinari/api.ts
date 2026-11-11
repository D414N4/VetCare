import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Paginated, VaccinareDto } from '@vetcare/shared';
import { api } from '../../api/client';
import { invalidateClinical } from '../consultatii/api';

export function useVaccinari(params: object) {
  return useQuery({
    queryKey: ['vaccinari', 'list', params],
    queryFn: async () => (await api.get<Paginated<VaccinareDto>>('/vaccinari', { params })).data,
  });
}
export function useVaccinareMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      method = 'post',
      body,
    }: {
      id?: number;
      method?: 'post' | 'patch' | 'delete';
      body?: unknown;
    }) =>
      (
        await api.request<VaccinareDto>({
          method,
          url: `/vaccinari${id === undefined ? '' : `/${id}`}`,
          data: body,
        })
      ).data,
    onSuccess: () => invalidateClinical(client),
  });
}
