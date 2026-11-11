import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AnimalDto, Paginated } from '@vetcare/shared';
import { api } from '../../api/client';
import { readCatalogParams } from '../medici/catalog';
import { invalidatePatients } from '../proprietari/api';
import { positiveId } from '../proprietari/common';

export const animalSorts = ['nume', 'specie', 'proprietar', 'dataNasterii', 'creatLa'] as const;
export const readAnimaleParams = (search: URLSearchParams) => ({
  ...readCatalogParams(search, animalSorts),
  ...(positiveId(search.get('specieId')) ? { specieId: positiveId(search.get('specieId'))! } : {}),
  ...(positiveId(search.get('proprietarId'))
    ? { proprietarId: positiveId(search.get('proprietarId'))! }
    : {}),
});
export type AnimaleParams = ReturnType<typeof readAnimaleParams>;
export type CreateAnimalBody = Pick<
  AnimalDto,
  | 'proprietarId'
  | 'specieId'
  | 'nume'
  | 'rasa'
  | 'sex'
  | 'dataNasterii'
  | 'culoare'
  | 'microcip'
  | 'sterilizat'
  | 'observatii'
>;
export type UpdateAnimalBody = Partial<CreateAnimalBody> & { activ?: boolean };
export const animalKeys = {
  all: ['animale'] as const,
  list: (params: AnimaleParams) => ['animale', 'list', params] as const,
  detail: (id: number | null) => ['animale', 'detail', id] as const,
};
export const useAnimale = (params: AnimaleParams) =>
  useQuery({
    queryKey: animalKeys.list(params),
    queryFn: async () => (await api.get<Paginated<AnimalDto>>('/animale', { params })).data,
  });
export const animalQuery = (id: number) => ({
  queryKey: animalKeys.detail(id),
  queryFn: async () => (await api.get<AnimalDto>(`/animale/${id}`)).data,
});
export const useAnimal = (id: number | null) =>
  useQuery({
    queryKey: animalKeys.detail(id),
    queryFn: async () => (await api.get<AnimalDto>(`/animale/${id}`)).data,
    enabled: id !== null,
  });
export function useSaveAnimal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (
      input: { id: number; body: UpdateAnimalBody } | { body: CreateAnimalBody },
    ) =>
      'id' in input
        ? (await api.patch<AnimalDto>(`/animale/${input.id}`, input.body)).data
        : (await api.post<AnimalDto>('/animale', input.body)).data,
    onSuccess: () => invalidatePatients(client),
  });
}
export function useDeleteAnimal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/animale/${id}`);
    },
    onSuccess: () => invalidatePatients(client),
  });
}
