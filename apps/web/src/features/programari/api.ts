import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { ProgramareDto, StatusProgramare } from '@vetcare/shared';
import { api } from '../../api/client';

export interface CalendarParams {
  de: string;
  pana: string;
  medicId?: number[];
  status: StatusProgramare[];
}
export interface SlotParams {
  medicId: number | null;
  data: string | null;
  durataMin: number;
}
export interface FreeSlot {
  start: string;
  sfarsit: string;
}
export type CreateProgramareBody = Pick<
  ProgramareDto,
  'animalId' | 'medicId' | 'dataOra' | 'durataMin' | 'motiv'
>;
export type UpdateProgramareBody = Partial<Omit<CreateProgramareBody, 'animalId'>>;
export const programareKeys = {
  all: ['programari'] as const,
  calendar: (params: CalendarParams) => ['programari', 'calendar', params] as const,
  detail: (id: number) => ['programari', 'detail', id] as const,
  slots: (params: SlotParams) => ['programari', 'slots', params] as const,
};
export function calendarSearch(params: CalendarParams) {
  const search = new URLSearchParams({ de: params.de, pana: params.pana });
  params.medicId?.forEach((id) => search.append('medicId', String(id)));
  params.status.forEach((status) => search.append('status', status));
  return search;
}
export const calendarQuery = (params: CalendarParams) => ({
  queryKey: programareKeys.calendar(params),
  queryFn: async () =>
    (await api.get<ProgramareDto[]>('/programari', { params: calendarSearch(params) })).data,
});
export const slotsQuery = (params: SlotParams) => ({
  queryKey: programareKeys.slots(params),
  queryFn: async () => (await api.get<FreeSlot[]>('/programari/intervale-libere', { params })).data,
  enabled: params.medicId !== null && params.data !== null,
});
export async function invalidateProgramari(client: QueryClient) {
  await Promise.all([
    client.invalidateQueries({ queryKey: programareKeys.all }),
    client.invalidateQueries({ queryKey: ['rapoarte'] }),
  ]);
}
type MutationInput =
  | { body: CreateProgramareBody }
  | { id: number; body: UpdateProgramareBody }
  | { id: number; action: 'anuleaza' | 'neprezentat' };
export function useSaveProgramare() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: MutationInput) => {
      if ('action' in input)
        return (await api.post<ProgramareDto>(`/programari/${input.id}/${input.action}`)).data;
      if ('id' in input)
        return (await api.patch<ProgramareDto>(`/programari/${input.id}`, input.body)).data;
      return (await api.post<ProgramareDto>('/programari', input.body)).data;
    },
    onSuccess: () => invalidateProgramari(client),
  });
}
