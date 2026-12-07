import { useState } from 'react';
import {
  Anchor,
  Button,
  Card,
  Chip,
  Group,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Tabs,
  Text,
  Tooltip,
} from '@mantine/core';
import { Link, useSearchParams } from 'react-router';
import {
  METODA_PLATA_LABELS,
  STATUS_FACTURA_LABELS,
  type ConsultatieListItemDto,
  type FacturaListItemDto,
} from '@vetcare/shared';
import { useAuth } from '../../auth/useAuth';
import {
  DataTable,
  DateRangeFilter,
  DateText,
  EmptyState,
  ErrorState,
  KpiCard,
  ListToolbar,
  Money,
  PageHeader,
  StatusBadge,
} from '../../components';
import { formatMedic, formatMoney } from '../../utils/format';
import { useCatalogLastPage } from '../medici/catalog';
import { ownerName } from '../proprietari/common';
import { useDeEmis, useFacturi } from './api';
import {
  canIssue,
  canPay,
  invoiceStatuses,
  nextStatuses,
  paymentMethods,
  readInvoiceParams,
  type InvoiceParams,
} from './common';
import { IncaseazaModal, PdfButton, useIssueInvoice, type PayTarget } from './FacturaActions';

function useInvoiceLocation() {
  const { utilizator } = useAuth();
  const [search, setSearch] = useSearchParams();
  const params = readInvoiceParams(search, utilizator?.rol);
  const update = (values: Record<string, string | string[]>, resetPage = true) =>
    setSearch((previous) => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(values)) {
        next.delete(key);
        if (Array.isArray(value)) for (const item of value) next.append(key, item);
        else if (value || key === 'de' || key === 'pana') next.set(key, value);
      }
      if (resetPage) next.set('page', '1');
      return next;
    });
  const onSort = (sort: string) =>
    update({
      sort,
      order: params.sort === sort && params.order === 'desc' ? 'asc' : 'desc',
    });
  return { params, update, onSort };
}

function InvoicesTab({
  params,
  update,
  onSort,
}: {
  params: InvoiceParams;
  update: (values: Record<string, string | string[]>, resetPage?: boolean) => void;
  onSort: (sort: string) => void;
}) {
  const { utilizator } = useAuth();
  const query = useFacturi(params);
  const [paying, setPaying] = useState<PayTarget | null>(null);
  useCatalogLastPage(query.data?.total, params.page, params.pageSize);
  return (
    <Stack>
      <SimpleGrid cols={{ base: 1, xs: 2 }} maw={560}>
        <KpiCard
          title="Emise neîncasate"
          value={query.data ? formatMoney(query.data.sumar.totalEmise) : '—'}
        />
        <KpiCard
          title="Încasate"
          value={query.data ? formatMoney(query.data.sumar.totalPlatite) : '—'}
        />
      </SimpleGrid>
      <Card>
        <ListToolbar
          search={params.search}
          onSearch={(search) => update({ search })}
          placeholder="Caută număr, proprietar sau animal…"
          filters={
            <>
              <DateRangeFilter
                value={[params.de ?? null, params.pana ?? null]}
                onChange={([de, pana]) => update({ de: de ?? '', pana: pana ?? '' })}
              />
              <Select
                label="Metodă de plată"
                value={params.metodaPlata ?? ''}
                data={[
                  { value: '', label: 'Toate' },
                  ...paymentMethods.map((value) => ({
                    value,
                    label: METODA_PLATA_LABELS[value],
                  })),
                ]}
                onChange={(value) => update({ metodaPlata: value ?? '' })}
              />
              <Stack gap={4}>
                <Text size="sm" fw={500}>
                  Status
                </Text>
                <Chip.Group
                  multiple
                  value={params.status}
                  onChange={(value) => {
                    const statuses = nextStatuses(value);
                    update({
                      status: statuses.length === invoiceStatuses.length ? [] : statuses,
                    });
                  }}
                >
                  <Group gap="xs" mih={36}>
                    {invoiceStatuses.map((value) => (
                      <Chip key={value} value={value} size="sm">
                        {STATUS_FACTURA_LABELS[value]}
                      </Chip>
                    ))}
                  </Group>
                </Chip.Group>
              </Stack>
            </>
          }
        />
        {query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <DataTable<FacturaListItemDto>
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
            emptyText="Nu există facturi pentru criteriile selectate."
            columns={[
              {
                key: 'numar',
                header: 'Număr',
                sortable: true,
                render: (row) => (
                  <Anchor
                    component={Link}
                    to={`/facturi/${row.id}`}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    {row.numar}
                  </Anchor>
                ),
              },
              {
                key: 'dataEmiterii',
                header: 'Data emiterii',
                hiddenBelow: 'md',
                sortable: true,
                render: (row) => <DateText value={row.dataEmiterii} format="datetime" />,
              },
              {
                key: 'proprietar',
                header: 'Proprietar',
                hiddenBelow: 'md',
                render: (row) => (
                  <Anchor component={Link} to={`/proprietari/${row.proprietar.id}`}>
                    {ownerName(row.proprietar)}
                  </Anchor>
                ),
              },
              {
                key: 'animal',
                header: 'Animal',
                hiddenBelow: 'lg',
                render: (row) => (
                  <Anchor component={Link} to={`/animale/${row.animal.id}`}>
                    {row.animal.nume}
                  </Anchor>
                ),
              },
              {
                key: 'medic',
                header: 'Medic',
                hiddenBelow: 'lg',
                render: (row) => formatMedic(row.medic),
              },
              {
                key: 'total',
                header: 'Total',
                sortable: true,
                align: 'right',
                render: (row) => <Money value={row.total} />,
              },
              {
                key: 'status',
                header: 'Status',
                render: (row) => <StatusBadge kind="factura" value={row.status} />,
              },
              {
                key: 'metodaPlata',
                header: 'Metodă',
                hiddenBelow: 'lg',
                render: (row) => (row.metodaPlata ? METODA_PLATA_LABELS[row.metodaPlata] : '—'),
              },
              {
                key: 'dataPlatii',
                header: 'Data plății',
                hiddenBelow: 'lg',
                render: (row) => <DateText value={row.dataPlatii} format="datetime" />,
              },
            ]}
            actions={(row) => (
              <Group gap="xs" wrap="nowrap">
                {canPay(utilizator?.rol, row.status) && (
                  <Button size="xs" color="teal" onClick={() => setPaying(row)}>
                    Încasează
                  </Button>
                )}
                <PdfButton factura={row} />
              </Group>
            )}
          />
        )}
      </Card>
      {paying && <IncaseazaModal factura={paying} onClose={() => setPaying(null)} />}
    </Stack>
  );
}

function PendingTab() {
  const query = useDeEmis();
  const { issue, pending, pendingId } = useIssueInvoice();
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const rows: ConsultatieListItemDto[] = query.data ?? [];
  return (
    <Card>
      {query.isPending ? (
        <Text c="dimmed">Se încarcă…</Text>
      ) : rows.length === 0 ? (
        <EmptyState text="Nu există consultații închise de facturat." />
      ) : (
        <Table.ScrollContainer minWidth={760}>
          <Table highlightOnHover verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Data</Table.Th>
                <Table.Th>Animal</Table.Th>
                <Table.Th>Proprietar</Table.Th>
                <Table.Th>Medic</Table.Th>
                <Table.Th>Diagnostic</Table.Th>
                <Table.Th>Acțiuni</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((row) => (
                <Table.Tr key={row.id}>
                  <Table.Td>
                    <Anchor component={Link} to={`/consultatii/${row.id}`}>
                      <DateText value={row.dataOra} format="datetime" />
                    </Anchor>
                  </Table.Td>
                  <Table.Td>
                    {row.animal.nume} ({row.animal.specie})
                  </Table.Td>
                  <Table.Td>{ownerName(row.proprietar)}</Table.Td>
                  <Table.Td>{formatMedic(row.medic)}</Table.Td>
                  <Table.Td>
                    <Tooltip label={row.diagnostic ?? '—'}>
                      <Text size="sm">
                        {row.diagnostic && row.diagnostic.length > 60
                          ? `${row.diagnostic.slice(0, 60)}…`
                          : (row.diagnostic ?? '—')}
                      </Text>
                    </Tooltip>
                  </Table.Td>
                  <Table.Td>
                    <Button
                      size="xs"
                      loading={pendingId === row.id}
                      disabled={pending && pendingId !== row.id}
                      onClick={() => void issue(row.id)}
                    >
                      Emite factura
                    </Button>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      {rows.length === 100 && (
        <Text size="sm" c="dimmed" mt="sm">
          Sunt afișate cele mai recente 100 de consultații de facturat.
        </Text>
      )}
    </Card>
  );
}

export function Component() {
  const { utilizator } = useAuth();
  const { params, update, onSort } = useInvoiceLocation();
  const issuer = canIssue(utilizator?.rol);
  return (
    <>
      <PageHeader title="Facturi și încasări" />
      <Tabs
        value={params.tab}
        onChange={(tab) => update({ tab: tab === 'de-emis' ? 'de-emis' : '' }, false)}
        keepMounted={false}
      >
        <Tabs.List mb="md">
          <Tabs.Tab value="facturi">Facturi</Tabs.Tab>
          {issuer && <Tabs.Tab value="de-emis">De emis</Tabs.Tab>}
        </Tabs.List>
        <Tabs.Panel value="facturi">
          <InvoicesTab params={params} update={update} onSort={onSort} />
        </Tabs.Panel>
        {issuer && (
          <Tabs.Panel value="de-emis">
            <PendingTab />
          </Tabs.Panel>
        )}
      </Tabs>
    </>
  );
}
