import { useState } from 'react';
import { Badge, Button, Card, Select } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { CATEGORIE_SERVICIU_LABELS, type ServiciuDto } from '@vetcare/shared';
import { useSaveServiciu, useServicii, type ServiciiParams } from '../../api/servicii';
import { useAuth } from '../../auth/useAuth';
import {
  ActivFilter,
  DataTable,
  ErrorState,
  ListToolbar,
  Money,
  PageHeader,
  StatusBadge,
  confirmAction,
  type DataColumn,
} from '../../components';
import {
  catalogPermissions,
  readCatalogParams,
  useCatalogLastPage,
  useCatalogLocation,
} from '../medici/catalog';
import { categorieOptions, isCategorie, ServiciuForm } from './ServiciuForm';

const sorts = ['denumire', 'categorie', 'pret'] as const;
export function readServiciiParams(search: URLSearchParams): ServiciiParams {
  const categorie = search.get('categorie');
  return { ...readCatalogParams(search, sorts), ...(isCategorie(categorie) ? { categorie } : {}) };
}
const columns: DataColumn<ServiciuDto>[] = [
  { key: 'denumire', header: 'Denumire', sortable: true },
  {
    key: 'categorie',
    header: 'Categorie',
    hiddenBelow: 'md',
    sortable: true,
    render: (row) => <Badge variant="light">{CATEGORIE_SERVICIU_LABELS[row.categorie]}</Badge>,
  },
  {
    key: 'pret',
    header: 'Preț',
    sortable: true,
    align: 'right',
    render: (row) => <Money value={row.pret} />,
  },
  {
    key: 'durataMin',
    header: 'Durată',
    hiddenBelow: 'lg',
    render: (row) => `${row.durataMin} min`,
  },
  {
    key: 'activ',
    header: 'Stare',
    hiddenBelow: 'md',
    render: (row) => <StatusBadge kind="activ" value={row.activ} />,
  },
];
export function Component() {
  const { search, update, onSort } = useCatalogLocation(sorts);
  const params = readServiciiParams(search);
  const query = useServicii(params);
  const mutation = useSaveServiciu();
  const { utilizator } = useAuth();
  const { manage } = catalogPermissions(utilizator?.rol);
  const [editing, setEditing] = useState<ServiciuDto | null | undefined>();
  useCatalogLastPage(query.data?.total, params.page, params.pageSize);
  return (
    <>
      <PageHeader title="Servicii" description="Catalogul serviciilor și tarifelor clinicii." />
      <Card>
        <ListToolbar
          search={params.search}
          onSearch={(search) => update({ search })}
          placeholder="Caută după denumire…"
          addLabel="Adaugă serviciu"
          onAdd={manage ? () => setEditing(null) : undefined}
          filters={
            <>
              <Select
                label="Categorie"
                placeholder="Toate categoriile"
                clearable
                data={categorieOptions}
                value={params.categorie ?? null}
                onChange={(value) => update({ categorie: value ?? '' })}
              />
              <ActivFilter value={params.activ} onChange={(activ) => update({ activ })} />
            </>
          }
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
            emptyText="Nu există servicii pentru criteriile selectate."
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
                            title: row.activ ? 'Dezactivează serviciu' : 'Reactivează serviciu',
                            message: `${row.activ ? 'Dezactivați' : 'Reactivați'} serviciul „${row.denumire}”?`,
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
                                  ? 'Serviciul a fost dezactivat.'
                                  : 'Serviciul a fost reactivat.',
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
        <ServiciuForm
          key={editing?.id ?? 'new'}
          serviciu={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}
