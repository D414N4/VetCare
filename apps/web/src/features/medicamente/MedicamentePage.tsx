import { useState } from 'react';
import { Alert, Anchor, Badge, Button, Card, Select, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Link } from 'react-router';
import { STARE_STOC_LABELS, type MedicamentDto, type StareStoc } from '@vetcare/shared';
import {
  criticalStockParams,
  useMedicamente,
  useSaveMedicament,
  type MedicamenteParams,
} from '../../api/medicamente';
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
import { formatQuantity } from '../../utils/format';
import {
  catalogPermissions,
  readCatalogParams,
  useCatalogLastPage,
  useCatalogLocation,
} from '../medici/catalog';
import { MedicamentForm } from './MedicamentForm';
import { StockModal } from './StockModal';

const sorts = ['denumire', 'stocCurent', 'pretUnitar'] as const;
function isStareStoc(value: string | null): value is StareStoc {
  return value === 'critic' || value === 'atentie' || value === 'ok';
}
export function readMedicamenteParams(search: URLSearchParams): MedicamenteParams {
  const stareStoc = search.get('stareStoc');
  const esteVaccin = search.get('esteVaccin');
  return {
    ...readCatalogParams(search, sorts),
    ...(isStareStoc(stareStoc) ? { stareStoc } : {}),
    ...(esteVaccin === 'true' || esteVaccin === 'false' ? { esteVaccin } : {}),
  };
}
export const stockColor = (state: StareStoc) =>
  ({ critic: 'red', atentie: 'orange', ok: 'teal' })[state];
export function StockDisplay({ medicament }: { medicament: MedicamentDto }) {
  return (
    <Text component="span" fw={700} c={stockColor(medicament.stareStoc)}>
      {formatQuantity(medicament.stocCurent, medicament.unitateMasura)}
    </Text>
  );
}
const columns: DataColumn<MedicamentDto>[] = [
  {
    key: 'denumire',
    header: 'Denumire',
    sortable: true,
    render: (row) => (
      <>
        {row.denumire} {row.esteVaccin && <Badge variant="light">Vaccin</Badge>}
      </>
    ),
  },
  { key: 'forma', header: 'Formă', hiddenBelow: 'lg', render: (row) => row.forma || '—' },
  { key: 'unitateMasura', header: 'U.M.', hiddenBelow: 'md' },
  {
    key: 'pretUnitar',
    header: 'Preț unitar',
    hiddenBelow: 'md',
    sortable: true,
    align: 'right',
    render: (row) => <Money value={row.pretUnitar} />,
  },
  {
    key: 'stocCurent',
    header: 'Stoc curent',
    sortable: true,
    render: (row) => <StockDisplay medicament={row} />,
  },
  {
    key: 'stocMinim',
    header: 'Stoc minim',
    hiddenBelow: 'lg',
    render: (row) => formatQuantity(row.stocMinim, row.unitateMasura),
  },
  {
    key: 'stareStoc',
    header: 'Stare stoc',
    render: (row) => <StatusBadge kind="stoc" value={row.stareStoc} />,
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
  const params = readMedicamenteParams(search);
  const query = useMedicamente(params);
  const critical = useMedicamente(criticalStockParams);
  const mutation = useSaveMedicament();
  const { utilizator } = useAuth();
  const permissions = catalogPermissions(utilizator?.rol);
  const [editing, setEditing] = useState<MedicamentDto | null | undefined>();
  const [stock, setStock] = useState<{
    medicament: MedicamentDto;
    mode: 'intrare' | 'ajustare';
  } | null>(null);
  useCatalogLastPage(query.data?.total, params.page, params.pageSize);
  return (
    <>
      <PageHeader
        title="Medicamente"
        description="Catalogul medicamentelor și gestiunea stocului."
      />
      {critical.isError && (
        <ErrorState error={critical.error} onRetry={() => void critical.refetch()} />
      )}
      {!!critical.data?.total && (
        <Alert color="orange" mb="md">
          {critical.data.total} medicamente sunt sub stocul minim.{' '}
          <Anchor component={Link} to="/rapoarte/stoc">
            Vezi raportul de stoc și consum
          </Anchor>
        </Alert>
      )}
      <Card>
        <ListToolbar
          search={params.search}
          onSearch={(search) => update({ search })}
          placeholder="Caută după denumire…"
          addLabel="Adaugă medicament"
          onAdd={permissions.manage ? () => setEditing(null) : undefined}
          filters={
            <>
              <Select
                label="Tip"
                value={params.esteVaccin ?? ''}
                data={[
                  { value: '', label: 'Toate' },
                  { value: 'false', label: 'Medicamente' },
                  { value: 'true', label: 'Vaccinuri' },
                ]}
                onChange={(value) => update({ esteVaccin: value ?? '' })}
              />
              <Select
                label="Stare stoc"
                placeholder="Toate"
                clearable
                value={params.stareStoc ?? null}
                data={Object.entries(STARE_STOC_LABELS).map(([value, label]) => ({ value, label }))}
                onChange={(value) => update({ stareStoc: value ?? '' })}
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
            emptyText="Nu există medicamente pentru criteriile selectate."
            actions={
              permissions.stockEntry || permissions.manage
                ? (row) => (
                    <>
                      {permissions.stockEntry && (
                        <Button
                          size="xs"
                          variant="subtle"
                          onClick={() => setStock({ medicament: row, mode: 'intrare' })}
                        >
                          Intrare în stoc
                        </Button>
                      )}
                      {permissions.stockAdjustment && (
                        <Button
                          size="xs"
                          variant="subtle"
                          onClick={() => setStock({ medicament: row, mode: 'ajustare' })}
                        >
                          Ajustare stoc
                        </Button>
                      )}
                      {permissions.manage && (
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
                                title: row.activ
                                  ? 'Dezactivează medicament'
                                  : 'Reactivează medicament',
                                message: `${row.activ ? 'Dezactivați' : 'Reactivați'} medicamentul „${row.denumire}”?`,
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
                                      ? 'Medicamentul a fost dezactivat.'
                                      : 'Medicamentul a fost reactivat.',
                                  });
                                },
                              })
                            }
                          >
                            {row.activ ? 'Dezactivează' : 'Reactivează'}
                          </Button>
                        </>
                      )}
                    </>
                  )
                : undefined
            }
          />
        )}
      </Card>
      {permissions.manage && editing !== undefined && (
        <MedicamentForm
          key={editing?.id ?? 'new'}
          medicament={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {stock &&
        (stock.mode === 'intrare' ? permissions.stockEntry : permissions.stockAdjustment) && (
          <StockModal
            key={`${stock.medicament.id}-${stock.mode}`}
            {...stock}
            onClose={() => setStock(null)}
          />
        )}
    </>
  );
}
