import { useState } from 'react';
import { Anchor, Button, Card, Group, Select } from '@mantine/core';
import { Link } from 'react-router';
import type { VaccinareDto } from '@vetcare/shared';
import {
  confirmAction,
  DataTable,
  DateRangeFilter,
  DateText,
  ErrorState,
  ListToolbar,
  MedicamentSelect,
  PageHeader,
  StatusBadge,
} from '../../components';
import { clinicNow, dayjs } from '../../utils/dates';
import { useCatalogLastPage } from '../medici/catalog';
import { ownerName } from '../proprietari/common';
import { useClinicalLocation } from '../consultatii/location';
import { useVaccinareMutation, useVaccinari } from './api';
import { VaccinareEditModal, VaccinareExternaFormModal } from './VaccinareForm';

export function rapelStatus(date: string | null) {
  if (!date) return 'fara';
  const today = clinicNow().format('YYYY-MM-DD');
  return date < today
    ? 'restant'
    : date <= dayjs(today).add(30, 'day').format('YYYY-MM-DD')
      ? 'curand'
      : 'valabil';
}
export function Component() {
  const { params, update, onSort } = useClinicalLocation(true);
  const query = useVaccinari(params);
  const mutation = useVaccinareMutation();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<VaccinareDto>();
  useCatalogLastPage(query.data?.total, params.page, params.pageSize);
  return (
    <>
      <PageHeader title="Registrul de vaccinări" />
      <Card>
        <ListToolbar
          search={params.search}
          onSearch={(search) => update({ search })}
          placeholder="Caută animal, proprietar, vaccin sau serie lot…"
          addLabel="Adaugă vaccinare externă"
          onAdd={() => setCreating(true)}
          filters={
            <>
              <DateRangeFilter
                value={[params.de ?? null, params.pana ?? null]}
                onChange={([de, pana]) => update({ de: de ?? '', pana: pana ?? '' })}
              />
              <MedicamentSelect
                label="Vaccin"
                esteVaccin
                value={params.medicamentId ?? null}
                onChange={(id) => update({ medicamentId: id ? String(id) : '' })}
              />
              <Select
                label="Origine"
                value={params.externa ?? ''}
                data={[
                  { value: '', label: 'Toate' },
                  { value: 'false', label: 'În clinică' },
                  { value: 'true', label: 'Externe' },
                ]}
                onChange={(value) => update({ externa: value ?? '' })}
              />
            </>
          }
        />
        {query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <DataTable<VaccinareDto>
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
            emptyText="Nu există vaccinări pentru criteriile selectate."
            columns={[
              {
                key: 'dataAdministrarii',
                header: 'Data administrării',
                sortable: true,
                render: (row) => <DateText value={row.dataAdministrarii} />,
              },
              {
                key: 'animal',
                header: 'Animal',
                render: (row) => (
                  <Anchor component={Link} to={`/animale/${row.animalId}`}>
                    {row.animal.nume}
                  </Anchor>
                ),
              },
              {
                key: 'proprietar',
                header: 'Proprietar',
                render: (row) => ownerName(row.proprietar),
              },
              { key: 'vaccin', header: 'Vaccin' },
              { key: 'serieLot', header: 'Serie lot', render: (row) => row.serieLot ?? '—' },
              {
                key: 'dataRapel',
                header: 'Rapel',
                sortable: true,
                render: (row) => (
                  <>
                    <DateText value={row.dataRapel} />{' '}
                    <StatusBadge kind="rapel" value={rapelStatus(row.dataRapel)} />
                  </>
                ),
              },
              {
                key: 'externa',
                header: 'Origine',
                render: (row) =>
                  row.externa ? (
                    'Externă'
                  ) : (
                    <Anchor component={Link} to={`/consultatii/${row.consultatieId}`}>
                      Clinică
                    </Anchor>
                  ),
              },
            ]}
            actions={(row) => (
              <Group gap="xs" wrap="nowrap">
                <Button variant="light" size="xs" onClick={() => setEditing(row)}>
                  Editează
                </Button>
                {row.externa && (
                  <Button
                    color="red"
                    variant="light"
                    size="xs"
                    disabled={mutation.isPending}
                    onClick={() =>
                      confirmAction({
                        title: 'Șterge vaccinarea externă',
                        message: `Ștergeți vaccinarea cu ${row.vaccin}?`,
                        onConfirm: async () => {
                          await mutation.mutateAsync({ id: row.id, method: 'delete' });
                        },
                      })
                    }
                  >
                    Șterge
                  </Button>
                )}
              </Group>
            )}
          />
        )}
      </Card>
      {creating && <VaccinareExternaFormModal onClose={() => setCreating(false)} />}
      {editing && (
        <VaccinareEditModal
          key={editing.id}
          vaccination={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}
