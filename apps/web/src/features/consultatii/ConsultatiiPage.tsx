import { useState } from 'react';
import { Anchor, Button, Card, Select, Text, Tooltip } from '@mantine/core';
import { Link } from 'react-router';
import type { ConsultatieListItemDto } from '@vetcare/shared';
import { useAuth } from '../../auth/useAuth';
import {
  DataTable,
  DateRangeFilter,
  DateText,
  ErrorState,
  ListToolbar,
  MedicSelect,
  PageHeader,
  StatusBadge,
} from '../../components';
import { useCatalogLastPage } from '../medici/catalog';
import { ownerName } from '../proprietari/common';
import { useConsultatii } from './api';
import { canCreateConsultatie } from './common';
import { useClinicalLocation } from './location';
import { UrgentaModal } from './UrgentaModal';

export function Component() {
  const { utilizator } = useAuth();
  const { params, update, onSort } = useClinicalLocation(
    false,
    utilizator?.rol,
    utilizator?.medicId,
  );
  const query = useConsultatii(params);
  const [creating, setCreating] = useState(false);
  useCatalogLastPage(query.data?.total, params.page, params.pageSize);
  return (
    <>
      <PageHeader title="Consultații" />
      <Card>
        <ListToolbar
          search={params.search}
          onSearch={(search) => update({ search })}
          placeholder="Caută animal, proprietar sau diagnostic…"
          addLabel="Consultație de urgență"
          onAdd={canCreateConsultatie(utilizator?.rol) ? () => setCreating(true) : undefined}
          filters={
            <>
              <DateRangeFilter
                value={[params.de ?? null, params.pana ?? null]}
                onChange={([de, pana]) => update({ de: de ?? '', pana: pana ?? '' })}
              />
              <MedicSelect
                value={params.medicId ?? null}
                placeholder="Toți"
                onChange={(value) => update({ medicId: value ? String(value) : 'toate' })}
              />
              <Select
                label="Stare"
                value={params.inchisa ?? ''}
                data={[
                  { value: '', label: 'Toate' },
                  { value: 'false', label: 'Deschise' },
                  { value: 'true', label: 'Închise' },
                ]}
                onChange={(value) => update({ inchisa: value ?? '' })}
              />
              <Select
                label="Facturată"
                value={params.facturata ?? ''}
                data={[
                  { value: '', label: 'Toate' },
                  { value: 'true', label: 'Da' },
                  { value: 'false', label: 'Nu' },
                ]}
                onChange={(value) => update({ facturata: value ?? '' })}
              />
            </>
          }
        />
        {query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <DataTable<ConsultatieListItemDto>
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
            emptyText="Nu există consultații pentru criteriile selectate."
            columns={[
              {
                key: 'dataOra',
                header: 'Data și ora',
                sortable: true,
                render: (row) => <DateText value={row.dataOra} format="datetime" />,
              },
              {
                key: 'animal',
                header: 'Animal',
                render: (row) => (
                  <Anchor component={Link} to={`/animale/${row.animal.id}`}>
                    {row.animal.nume} ({row.animal.specie})
                  </Anchor>
                ),
              },
              {
                key: 'proprietar',
                header: 'Proprietar',
                hiddenBelow: 'md',
                render: (row) => ownerName(row.proprietar),
              },
              {
                key: 'medic',
                header: 'Medic',
                hiddenBelow: 'lg',
                render: (row) => `Dr. ${row.medic.prenume} ${row.medic.nume}`,
              },
              {
                key: 'diagnostic',
                header: 'Diagnostic',
                hiddenBelow: 'md',
                render: (row) => (
                  <Tooltip label={row.diagnostic ?? '—'}>
                    <Text size="sm">
                      {row.diagnostic && row.diagnostic.length > 60
                        ? `${row.diagnostic.slice(0, 60)}…`
                        : (row.diagnostic ?? '—')}
                    </Text>
                  </Tooltip>
                ),
              },
              {
                key: 'inchisa',
                header: 'Stare',
                render: (row) => (
                  <StatusBadge kind="consultatie" value={row.inchisa ? 'inchisa' : 'deschisa'} />
                ),
              },
              {
                key: 'facturaActiva',
                header: 'Factură',
                hiddenBelow: 'lg',
                render: (row) =>
                  row.facturaActiva ? (
                    <>
                      {row.facturaActiva.numar}{' '}
                      <StatusBadge kind="factura" value={row.facturaActiva.status} />
                    </>
                  ) : (
                    '—'
                  ),
              },
            ]}
            actions={(row) => (
              <Button component={Link} to={`/consultatii/${row.id}`} variant="light" size="xs">
                Deschide
              </Button>
            )}
          />
        )}
      </Card>
      {creating && <UrgentaModal onClose={() => setCreating(false)} />}
    </>
  );
}
