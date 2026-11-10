import { useState } from 'react';
import {
  Button,
  Card,
  Group,
  Skeleton,
  Stack,
  Table,
  Text,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useSearchParams } from 'react-router';
import type { SpecieDto } from '@vetcare/shared';
import { useSaveSpecie, useSpecii } from '../../api/specii';
import { useAuth } from '../../auth/useAuth';
import { EmptyState, ErrorState, ListToolbar, PageHeader, confirmAction } from '../../components';
import { catalogPermissions } from '../medici/catalog';
import { SpecieForm } from './SpecieForm';

export const canDeleteSpecie = (specie: SpecieDto) => specie.nrAnimale === 0;
export function filterSpecii(rows: SpecieDto[], search: string, sort: string, order: string) {
  const normalize = (value: string) =>
    value
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLocaleLowerCase('ro-RO');
  const terms = normalize(search).split(/\s+/).filter(Boolean);
  return rows
    .filter((row) => terms.every((term) => normalize(row.denumire).includes(term)))
    .sort(
      (left, right) =>
        (sort === 'nrAnimale'
          ? left.nrAnimale - right.nrAnimale || left.denumire.localeCompare(right.denumire, 'ro')
          : left.denumire.localeCompare(right.denumire, 'ro')) * (order === 'desc' ? -1 : 1),
    );
}
export function Component() {
  const query = useSpecii();
  const mutation = useSaveSpecie();
  const { utilizator } = useAuth();
  const { manage } = catalogPermissions(utilizator?.rol);
  const [editing, setEditing] = useState<SpecieDto | null | undefined>();
  const [search, setSearch] = useSearchParams();
  const term = search.get('search') ?? '';
  const sort = search.get('sort') === 'nrAnimale' ? 'nrAnimale' : 'denumire';
  const order = search.get('order') === 'desc' ? 'desc' : 'asc';
  const rows = filterSpecii(query.data ?? [], term, sort, order);
  const update = (values: Record<string, string>) =>
    setSearch((previous) => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    });
  return (
    <>
      <PageHeader title="Specii" description="Numărul de animale include și animalele inactive." />
      <Card>
        <ListToolbar
          search={term}
          onSearch={(search) => update({ search })}
          placeholder="Caută după denumire…"
          addLabel="Adaugă specie"
          onAdd={manage ? () => setEditing(null) : undefined}
        />
        {query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : query.isPending ? (
          <Stack aria-label="Se încarcă speciile">
            {[1, 2, 3].map((id) => (
              <Skeleton key={id} h={40} />
            ))}
          </Stack>
        ) : (
          <>
            <Table.ScrollContainer minWidth={400}>
              <Table highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    {(['denumire', 'nrAnimale'] as const).map((field) => (
                      <Table.Th
                        key={field}
                        aria-sort={
                          sort === field ? (order === 'asc' ? 'ascending' : 'descending') : 'none'
                        }
                      >
                        <UnstyledButton
                          aria-label={`Sortează după ${field === 'denumire' ? 'denumire' : 'număr animale'}`}
                          onClick={() =>
                            update({
                              sort: field,
                              order: sort === field && order === 'asc' ? 'desc' : 'asc',
                            })
                          }
                        >
                          {field === 'denumire' ? 'Denumire' : 'Număr animale'}{' '}
                          {sort === field ? (order === 'asc' ? '↑' : '↓') : '↕'}
                        </UnstyledButton>
                      </Table.Th>
                    ))}
                    {manage && <Table.Th>Acțiuni</Table.Th>}
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {rows.map((row) => (
                    <Table.Tr key={row.id}>
                      <Table.Td>{row.denumire}</Table.Td>
                      <Table.Td>{row.nrAnimale}</Table.Td>
                      {manage && (
                        <Table.Td>
                          <Group justify="end">
                            <Button size="xs" variant="subtle" onClick={() => setEditing(row)}>
                              Editează
                            </Button>
                            <Tooltip
                              label="Specia are animale asociate și nu poate fi ștearsă."
                              disabled={canDeleteSpecie(row)}
                            >
                              <span>
                                <Button
                                  size="xs"
                                  variant="subtle"
                                  color="red"
                                  disabled={!canDeleteSpecie(row) || mutation.isPending}
                                  onClick={() =>
                                    confirmAction({
                                      title: 'Șterge specie',
                                      message: `Ștergeți definitiv specia „${row.denumire}”?`,
                                      confirmLabel: 'Șterge',
                                      onConfirm: async () => {
                                        await mutation.mutateAsync({ deleteId: row.id });
                                        notifications.show({
                                          color: 'teal',
                                          message: 'Specia a fost ștearsă.',
                                        });
                                      },
                                    })
                                  }
                                >
                                  Șterge
                                </Button>
                              </span>
                            </Tooltip>
                          </Group>
                        </Table.Td>
                      )}
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
            {!rows.length && <EmptyState text="Nu există specii pentru criteriile selectate." />}
            <Text size="sm" c="dimmed" mt="md">
              {rows.length} {rows.length === 1 ? 'specie' : 'specii'}
            </Text>
          </>
        )}
      </Card>
      {manage && editing !== undefined && (
        <SpecieForm
          key={editing?.id ?? 'new'}
          specie={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}
