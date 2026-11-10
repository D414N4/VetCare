import { useState } from 'react';
import { Loader, Select, Stack, type SelectProps } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useQuery } from '@tanstack/react-query';
import { CATEGORIE_SERVICIU_LABELS, type CategorieServiciu } from '@vetcare/shared';
import { api } from '../api/client';
import { queryKeys } from '../api/query-keys';
import { formatMoney, formatQuantity } from '../utils/format';
import { ErrorState } from './States';

export interface EntityOption {
  id: number;
  eticheta: string;
}
export interface MedicOption extends EntityOption {
  specializare?: string | null;
}
export interface SpecieOption {
  id: number;
  denumire: string;
}
export interface ServiciuOption extends EntityOption {
  categorie: CategorieServiciu;
  pret: number;
}
export interface MedicamentOption extends EntityOption {
  unitateMasura: string;
  pretUnitar: number;
  stocCurent: number;
  esteVaccin: boolean;
}
export interface EntitySelectProps extends Omit<SelectProps, 'data' | 'value' | 'onChange'> {
  value: number | null;
  onChange: (value: number | null) => void;
  selectedOption?: EntityOption | null;
}
function useOptions<T>(
  resource: string,
  params: Record<string, string | boolean> = {},
  enabled = true,
  endpoint = `/${resource}/optiuni`,
) {
  return useQuery({
    queryKey: queryKeys.options(resource, params),
    queryFn: async () => (await api.get<T[]>(endpoint, { params })).data,
    enabled,
  });
}
const preserveSelection = (
  options: { value: string; label: string; disabled?: boolean }[],
  selected?: EntityOption | null,
) =>
  selected && !options.some((option) => option.value === String(selected.id))
    ? [{ value: String(selected.id), label: selected.eticheta }, ...options]
    : options;

export function AsyncEntitySelect({
  resource,
  selectedOption,
  value,
  onChange,
  ...props
}: EntitySelectProps & { resource: 'animale' | 'proprietari' }) {
  const [search, setSearch] = useState('');
  const [debounced] = useDebouncedValue(search.trim(), 300);
  const query = useOptions<EntityOption>(resource, { search: debounced }, debounced.length >= 2);
  const data = preserveSelection(
    (query.data ?? []).map((item) => ({ value: String(item.id), label: item.eticheta })),
    selectedOption,
  );
  return (
    <Stack gap={4}>
      <Select
        {...props}
        searchable
        clearable
        value={value === null ? null : String(value)}
        data={data}
        onChange={(next) => onChange(next === null ? null : Number(next))}
        searchValue={search}
        onSearchChange={setSearch}
        filter={({ options }) => options}
        rightSection={query.isFetching ? <Loader size="xs" /> : undefined}
        nothingFoundMessage={
          debounced.length < 2 ? 'Introduceți cel puțin 2 caractere.' : 'Nu s-au găsit rezultate'
        }
      />
      {query.isError && (
        <ErrorState
          error={query.error}
          onRetry={() => {
            void query.refetch();
          }}
        />
      )}
    </Stack>
  );
}
export function MedicSelect({
  faraCont = false,
  selectedOption,
  value,
  onChange,
  ...props
}: EntitySelectProps & { faraCont?: boolean }) {
  const query = useOptions<MedicOption>('medici', faraCont ? { faraCont: true } : {});
  return (
    <Stack gap={4}>
      <Select
        label="Medic"
        {...props}
        searchable
        clearable
        data={preserveSelection(
          (query.data ?? []).map((item) => ({ value: String(item.id), label: item.eticheta })),
          selectedOption,
        )}
        value={value === null ? null : String(value)}
        onChange={(next) => onChange(next === null ? null : Number(next))}
        rightSection={query.isFetching ? <Loader size="xs" /> : undefined}
        nothingFoundMessage="Nu s-au găsit rezultate"
      />
      {query.isError && (
        <ErrorState
          error={query.error}
          onRetry={() => {
            void query.refetch();
          }}
        />
      )}
    </Stack>
  );
}
export function SpecieSelect({ selectedOption, value, onChange, ...props }: EntitySelectProps) {
  const query = useOptions<SpecieOption>('specii', {}, true, '/specii');
  return (
    <Stack gap={4}>
      <Select
        label="Specie"
        {...props}
        searchable
        clearable
        data={preserveSelection(
          (query.data ?? []).map((item) => ({ value: String(item.id), label: item.denumire })),
          selectedOption,
        )}
        value={value === null ? null : String(value)}
        onChange={(next) => onChange(next === null ? null : Number(next))}
        rightSection={query.isFetching ? <Loader size="xs" /> : undefined}
        nothingFoundMessage="Nu s-au găsit rezultate"
      />
      {query.isError && (
        <ErrorState
          error={query.error}
          onRetry={() => {
            void query.refetch();
          }}
        />
      )}
    </Stack>
  );
}
export function ServiciuSelect({
  selectedOption,
  value,
  onChange,
  disabledIds = [],
  ...props
}: EntitySelectProps & { disabledIds?: number[] }) {
  const query = useOptions<ServiciuOption>('servicii');
  const groups = Object.entries(CATEGORIE_SERVICIU_LABELS)
    .map(([category, label]) => ({
      group: label,
      items: (query.data ?? [])
        .filter((item) => item.categorie === category)
        .map((item) => ({
          value: String(item.id),
          label: `${item.eticheta} — ${formatMoney(item.pret)}`,
          disabled: disabledIds.includes(item.id),
        })),
    }))
    .filter((group) => group.items.length > 0);
  if (
    selectedOption &&
    !groups.some((group) => group.items.some((item) => item.value === String(selectedOption.id)))
  ) {
    groups.unshift({
      group: 'Selectat',
      items: [
        { value: String(selectedOption.id), label: selectedOption.eticheta, disabled: false },
      ],
    });
  }
  return (
    <Stack gap={4}>
      <Select
        label="Serviciu"
        {...props}
        searchable
        clearable
        data={groups}
        value={value === null ? null : String(value)}
        onChange={(next) => onChange(next === null ? null : Number(next))}
        rightSection={query.isFetching ? <Loader size="xs" /> : undefined}
        nothingFoundMessage="Nu s-au găsit rezultate"
      />
      {query.isError && (
        <ErrorState
          error={query.error}
          onRetry={() => {
            void query.refetch();
          }}
        />
      )}
    </Stack>
  );
}
export function MedicamentSelect({
  selectedOption,
  value,
  onChange,
  requireStock = false,
  esteVaccin,
  ...props
}: EntitySelectProps & { requireStock?: boolean; esteVaccin?: boolean }) {
  const query = useOptions<MedicamentOption>(
    'medicamente',
    esteVaccin === undefined ? {} : { esteVaccin },
  );
  const data = preserveSelection(
    (query.data ?? []).map((item) => ({
      value: String(item.id),
      label: `${item.eticheta} — stoc ${formatQuantity(item.stocCurent, item.unitateMasura)}`,
      disabled: requireStock && item.stocCurent <= 0,
    })),
    selectedOption,
  );
  return (
    <Stack gap={4}>
      <Select
        label="Medicament"
        {...props}
        searchable
        clearable
        data={data}
        value={value === null ? null : String(value)}
        onChange={(next) => onChange(next === null ? null : Number(next))}
        rightSection={query.isFetching ? <Loader size="xs" /> : undefined}
        nothingFoundMessage="Nu s-au găsit rezultate"
      />
      {query.isError && (
        <ErrorState
          error={query.error}
          onRetry={() => {
            void query.refetch();
          }}
        />
      )}
    </Stack>
  );
}
