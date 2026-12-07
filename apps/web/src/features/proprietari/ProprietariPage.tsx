import { useState } from 'react';
import { Anchor, Badge, Button, Card } from '@mantine/core';
import { Link } from 'react-router';
import type { ProprietarDto } from '@vetcare/shared';
import { useAuth } from '../../auth/useAuth';
import {
  ActivFilter,
  DataTable,
  ErrorState,
  ListToolbar,
  PageHeader,
  StatusBadge,
  type DataColumn,
} from '../../components';
import { formatDate, formatPhone } from '../../utils/format';
import { useCatalogLastPage, useCatalogLocation } from '../medici/catalog';
import { canManagePatients, ownerName } from './common';
import { ownerSorts, useProprietari } from './api';
import { ProprietarForm } from './ProprietarForm';
import { ProprietarActions } from './ProprietarActions';

export function Component() {
  const { utilizator } = useAuth();
  const manage = canManagePatients(utilizator?.rol);
  const { params, update, onSort } = useCatalogLocation(ownerSorts);
  const query = useProprietari(params);
  const [editing, setEditing] = useState<ProprietarDto | null | undefined>();
  useCatalogLastPage(query.data?.total, params.page, params.pageSize);
  const columns: DataColumn<ProprietarDto>[] = [
    {
      key: 'nume',
      header: 'Nume',
      sortable: true,
      render: (row) => (
        <Anchor component={Link} to={`/proprietari/${row.id}`}>
          {ownerName(row)}
        </Anchor>
      ),
    },
    {
      key: 'telefon',
      header: 'Telefon',
      render: (row) => <Anchor href={`tel:${row.telefon}`}>{formatPhone(row.telefon)}</Anchor>,
    },
    {
      key: 'email',
      header: 'Email',
      hiddenBelow: 'lg',
      render: (row) =>
        row.email ? <Anchor href={`mailto:${row.email}`}>{row.email}</Anchor> : '—',
    },
    {
      key: 'nrAnimale',
      header: 'Animale',
      sortable: true,
      render: (row) => <Badge>{row.nrAnimale}</Badge>,
    },
    {
      key: 'creatLa',
      header: 'Adăugat la',
      hiddenBelow: 'md',
      sortable: true,
      render: (row) => formatDate(row.creatLa),
    },
    ...(params.activ === 'true'
      ? []
      : [
          {
            key: 'activ' as const,
            header: 'Stare',
            hiddenBelow: 'md' as const,
            render: (row: ProprietarDto) => <StatusBadge kind="activ" value={row.activ} />,
          },
        ]),
  ];
  return (
    <>
      <PageHeader title="Proprietari" description="Proprietarii și datele lor de contact." />
      <Card>
        <ListToolbar
          search={params.search}
          onSearch={(search) => update({ search })}
          placeholder="Caută după nume, telefon, email sau animal…"
          addLabel="Adaugă proprietar"
          onAdd={manage ? () => setEditing(null) : undefined}
          filters={<ActivFilter value={params.activ} onChange={(activ) => update({ activ })} />}
        />
        {query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <DataTable
            columns={columns}
            rows={query.data?.items ?? []}
            loading={query.isPending}
            total={query.data?.total ?? 0}
            page={params.page}
            pageSize={params.pageSize}
            sort={params.sort}
            order={params.order}
            onSort={onSort}
            onPage={(page) => update({ page: String(page) }, false)}
            onPageSize={(size) => update({ pageSize: String(size) })}
            emptyText="Nu există proprietari pentru criteriile selectate."
            emptyAction={
              manage ? (
                <Button onClick={() => setEditing(null)}>Adaugă proprietar</Button>
              ) : undefined
            }
            actions={
              manage
                ? (row) => <ProprietarActions proprietar={row} onEdit={() => setEditing(row)} />
                : undefined
            }
          />
        )}
      </Card>
      {manage && editing !== undefined && (
        <ProprietarForm
          key={editing?.id ?? 'new'}
          proprietar={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}
