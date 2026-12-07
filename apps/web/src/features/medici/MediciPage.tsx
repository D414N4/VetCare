import { useState } from 'react';
import { Button, Card } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import type { MedicDto } from '@vetcare/shared';
import { useMedici, useSaveMedic } from '../../api/medici';
import { useAuth } from '../../auth/useAuth';
import {
  ActivFilter,
  DataTable,
  ErrorState,
  ListToolbar,
  PageHeader,
  StatusBadge,
  confirmAction,
  type DataColumn,
} from '../../components';
import { formatMedic } from '../../utils/format';
import { catalogPermissions, useCatalogLastPage, useCatalogLocation } from './catalog';
import { MedicForm } from './MedicForm';

const sorts = ['nume', 'specializare'] as const;
const columns: DataColumn<MedicDto>[] = [
  { key: 'nume', header: 'Nume', sortable: true, render: formatMedic },
  {
    key: 'specializare',
    header: 'Specializare',
    hiddenBelow: 'md',
    sortable: true,
    render: (row) => row.specializare || '—',
  },
  { key: 'telefon', header: 'Telefon', render: (row) => row.telefon || '—' },
  { key: 'email', header: 'Email', hiddenBelow: 'lg', render: (row) => row.email || '—' },
  {
    key: 'areCont',
    header: 'Cont',
    hiddenBelow: 'md',
    render: (row) => (row.areCont ? <span aria-label="Are cont">✓</span> : '—'),
  },
  {
    key: 'activ',
    header: 'Stare',
    render: (row) => <StatusBadge kind="activ" value={row.activ} />,
  },
];
export function medicActivationMessage(medic: MedicDto) {
  return medic.activ
    ? `Dezactivați medicul ${formatMedic(medic)}?${medic.areCont ? ' Contul de utilizator asociat va fi dezactivat și el.' : ''}`
    : `Reactivați medicul ${formatMedic(medic)}?${medic.areCont ? ' Contul de utilizator asociat nu va fi reactivat automat.' : ''}`;
}
export function Component() {
  const { params, update, onSort } = useCatalogLocation(sorts);
  const query = useMedici(params);
  const mutation = useSaveMedic();
  const { utilizator } = useAuth();
  const { manage } = catalogPermissions(utilizator?.rol);
  const [editing, setEditing] = useState<MedicDto | null | undefined>();
  useCatalogLastPage(query.data?.total, params.page, params.pageSize);
  return (
    <>
      <PageHeader title="Medici" description="Echipa medicală a clinicii." />
      <Card>
        <ListToolbar
          search={params.search}
          onSearch={(search) => update({ search })}
          placeholder="Caută după nume sau specializare…"
          addLabel="Adaugă medic"
          onAdd={manage ? () => setEditing(null) : undefined}
          filters={<ActivFilter value={params.activ} onChange={(activ) => update({ activ })} />}
        />
        {query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <DataTable
            columns={columns}
            rows={query.data?.items ?? []}
            total={query.data?.total ?? 0}
            page={params.page}
            pageSize={params.pageSize}
            sort={params.sort}
            order={params.order}
            loading={query.isPending}
            onSort={onSort}
            onPage={(page) => update({ page: String(page) }, false)}
            onPageSize={(size) => update({ pageSize: String(size) })}
            emptyText="Nu există medici pentru criteriile selectate."
            actions={
              manage
                ? (row) => (
                    <>
                      <Button size="xs" variant="subtle" onClick={() => setEditing(row)}>
                        Editează
                      </Button>
                      <Button
                        size="xs"
                        variant="subtle"
                        color={row.activ ? 'red' : 'teal'}
                        disabled={mutation.isPending}
                        onClick={() =>
                          confirmAction({
                            title: row.activ ? 'Dezactivează medic' : 'Reactivează medic',
                            message: medicActivationMessage(row),
                            destructive: row.activ,
                            confirmLabel: row.activ ? 'Dezactivează' : 'Reactivează',
                            onConfirm: async () => {
                              await mutation.mutateAsync({
                                id: row.id,
                                body: { activ: !row.activ },
                              });
                              notifications.show({
                                color: 'teal',
                                message: row.activ
                                  ? 'Medicul a fost dezactivat.'
                                  : 'Medicul a fost reactivat.',
                              });
                            },
                          })
                        }
                      >
                        {row.activ ? 'Dezactivează' : 'Reactivează'}
                      </Button>
                    </>
                  )
                : undefined
            }
          />
        )}
      </Card>
      {manage && editing !== undefined && (
        <MedicForm
          key={editing?.id ?? 'new'}
          medic={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}
