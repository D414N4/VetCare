import { useEffect, useState } from 'react';
import { ActionIcon, Badge, Button, Card, Select, Tooltip } from '@mantine/core';
import { IconEdit, IconKey, IconUserCheck, IconUserOff } from '@tabler/icons-react';
import { useSearchParams } from 'react-router';
import { notifications } from '@mantine/notifications';
import { ROL_LABELS, type Rol, type UtilizatorDto } from '@vetcare/shared';
import { useSaveUtilizator, useUtilizatori, type UtilizatoriParams } from '../../api/utilizatori';
import { useAuth } from '../../auth/useAuth';
import { PageHeader } from '../../components/PageHeader';
import { ListToolbar } from '../../components/ListToolbar';
import { DataTable, type DataColumn } from '../../components/DataTable';
import { ActivFilter } from '../../components/Filters';
import { DateText, StatusBadge } from '../../components/Display';
import { ErrorState } from '../../components/States';
import { confirmAction } from '../../components/ConfirmAction';
import { formatMedic } from '../../utils/format';
import { isOwnAccount } from '../../utils/validation';
import { UtilizatorForm } from './UtilizatorForm';
import { ResetPasswordModal } from './ResetPasswordModal';

const sortFields = ['numeComplet', 'email', 'rol', 'creatLa'] as const;
function isSort(value: string | null): value is UtilizatoriParams['sort'] {
  return sortFields.some((field) => field === value);
}
function isRole(value: string | null): value is Rol {
  return value === 'admin' || value === 'receptie' || value === 'medic';
}
function positiveInt(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}
export function readUtilizatoriParams(search: URLSearchParams): UtilizatoriParams {
  const sort = search.get('sort');
  const role = search.get('rol');
  const activ = search.get('activ');
  const size = positiveInt(search.get('pageSize'), 20);
  return {
    page: positiveInt(search.get('page'), 1),
    pageSize: [10, 20, 50].includes(size) ? size : 20,
    sort: isSort(sort) ? sort : 'numeComplet',
    order: search.get('order') === 'desc' ? 'desc' : 'asc',
    search: search.get('search') ?? '',
    activ: activ === 'false' || activ === 'toate' ? activ : 'true',
    ...(isRole(role) ? { rol: role } : {}),
  };
}
const columns: DataColumn<UtilizatorDto>[] = [
  { key: 'numeComplet', header: 'Nume complet', sortable: true },
  { key: 'email', header: 'Email', hiddenBelow: 'lg', sortable: true },
  {
    key: 'rol',
    header: 'Rol',
    sortable: true,
    render: (row) => <Badge variant="light">{ROL_LABELS[row.rol]}</Badge>,
  },
  {
    key: 'medic',
    header: 'Medic asociat',
    hiddenBelow: 'md',
    render: (row) => (row.medic ? formatMedic(row.medic) : '—'),
  },
  {
    key: 'activ',
    header: 'Stare',
    render: (row) => <StatusBadge kind="activ" value={row.activ} />,
  },
  {
    key: 'creatLa',
    header: 'Creat la',
    hiddenBelow: 'md',
    sortable: true,
    render: (row) => <DateText value={row.creatLa} />,
  },
];
export function Component() {
  const [search, setSearch] = useSearchParams();
  const params = readUtilizatoriParams(search);
  const query = useUtilizatori(params);
  const mutation = useSaveUtilizator();
  const { utilizator } = useAuth();
  const [editing, setEditing] = useState<UtilizatorDto | null | undefined>(undefined);
  const [resetting, setResetting] = useState<UtilizatorDto | null>(null);
  useEffect(() => {
    if (!query.data) return;
    const lastPage = Math.max(1, Math.ceil(query.data.total / params.pageSize));
    if (params.page > lastPage) {
      setSearch(
        (previous) => {
          const next = new URLSearchParams(previous);
          next.set('page', String(lastPage));
          return next;
        },
        { replace: true },
      );
    }
  }, [query.data, params.page, params.pageSize, setSearch]);
  const updateParams = (values: Record<string, string>, resetPage = true) =>
    setSearch((previous) => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      if (resetPage) next.set('page', '1');
      return next;
    });
  return (
    <>
      <PageHeader
        title="Utilizatori"
        description="Administrarea conturilor și a accesului în VetCare."
      />
      <Card>
        <ListToolbar
          search={params.search}
          onSearch={(value) => updateParams({ search: value })}
          placeholder="Caută după nume sau email…"
          addLabel="Adaugă utilizator"
          onAdd={() => setEditing(null)}
          filters={
            <>
              <Select
                label="Rol"
                placeholder="Toate rolurile"
                clearable
                w={{ base: '100%', sm: 180 }}
                data={Object.entries(ROL_LABELS).map(([value, label]) => ({ value, label }))}
                value={params.rol ?? null}
                onChange={(value) => updateParams({ rol: value ?? '' })}
              />
              <ActivFilter
                value={params.activ}
                onChange={(value) => updateParams({ activ: value })}
              />
            </>
          }
        />
        {query.isError ? (
          <ErrorState
            error={query.error}
            onRetry={() => {
              void query.refetch();
            }}
          />
        ) : (
          <DataTable
            columns={columns}
            rows={query.data?.items ?? []}
            total={query.data?.total ?? 0}
            loading={query.isPending || query.isFetching}
            page={params.page}
            pageSize={params.pageSize}
            sort={params.sort}
            order={params.order}
            onPage={(value) => updateParams({ page: String(value) }, false)}
            onPageSize={(value) => updateParams({ pageSize: String(value) })}
            onSort={(key) =>
              updateParams({
                sort: key,
                order: params.sort === key && params.order === 'asc' ? 'desc' : 'asc',
              })
            }
            emptyText={
              params.search || params.rol || params.activ !== 'true'
                ? 'Nu există utilizatori pentru filtrele alese.'
                : 'Nu există utilizatori. Adăugați primul utilizator.'
            }
            emptyAction={
              <Button variant="light" onClick={() => setEditing(null)}>
                Adaugă utilizator
              </Button>
            }
            actions={(row) => (
              <>
                <Tooltip label="Editează">
                  <ActionIcon
                    variant="subtle"
                    aria-label={`Editează ${row.numeComplet}`}
                    onClick={() => setEditing(row)}
                  >
                    <IconEdit size={18} />
                  </ActionIcon>
                </Tooltip>
                <Tooltip label="Resetează parola">
                  <ActionIcon
                    variant="subtle"
                    aria-label={`Resetează parola pentru ${row.numeComplet}`}
                    onClick={() => setResetting(row)}
                  >
                    <IconKey size={18} />
                  </ActionIcon>
                </Tooltip>
                <Tooltip
                  label={
                    isOwnAccount(row.id, utilizator?.id)
                      ? 'Nu vă puteți dezactiva propriul cont.'
                      : row.activ
                        ? 'Dezactivează'
                        : 'Reactivează'
                  }
                >
                  <span>
                    <ActionIcon
                      variant="subtle"
                      color={row.activ ? 'red' : 'teal'}
                      disabled={isOwnAccount(row.id, utilizator?.id) || mutation.isPending}
                      aria-label={`${row.activ ? 'Dezactivează' : 'Reactivează'} ${row.numeComplet}`}
                      onClick={() =>
                        confirmAction({
                          title: row.activ
                            ? 'Dezactivează utilizatorul'
                            : 'Reactivează utilizatorul',
                          message: `${row.activ ? 'Dezactivați' : 'Reactivați'} contul ${row.numeComplet}?`,
                          confirmLabel: row.activ ? 'Dezactivează' : 'Reactivează',
                          destructive: row.activ,
                          onConfirm: async () => {
                            await mutation.mutateAsync({ id: row.id, body: { activ: !row.activ } });
                            notifications.show({
                              color: 'teal',
                              message: `Utilizatorul a fost ${row.activ ? 'dezactivat' : 'reactivat'}.`,
                            });
                          },
                        })
                      }
                    >
                      {row.activ ? <IconUserOff size={18} /> : <IconUserCheck size={18} />}
                    </ActionIcon>
                  </span>
                </Tooltip>
              </>
            )}
          />
        )}
      </Card>
      {editing !== undefined && (
        <UtilizatorForm
          key={editing?.id ?? 'new'}
          user={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {resetting && <ResetPasswordModal user={resetting} onClose={() => setResetting(null)} />}
    </>
  );
}
