import { useQuery } from '@tanstack/react-query';
import type { TabloDeBordDto } from '@vetcare/shared';
import { api } from '../../api/client';
import { DASHBOARD_REFRESH_MS } from './common';

export const dashboardKey = ['rapoarte', 'tablou-de-bord'] as const;

export function useTabloDeBord() {
  return useQuery({
    queryKey: dashboardKey,
    queryFn: async () => (await api.get<TabloDeBordDto>('/rapoarte/tablou-de-bord')).data,
    refetchInterval: DASHBOARD_REFRESH_MS,
  });
}
