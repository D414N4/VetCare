import { useState } from 'react';
import { Button, Card } from '@mantine/core';
import type { AnimalDto } from '@vetcare/shared';
import { useAuth } from '../../auth/useAuth';
import {
  ActivFilter,
  AsyncEntitySelect,
  DataTable,
  ErrorState,
  ListToolbar,
  PageHeader,
  SpecieSelect,
} from '../../components';
import { useCatalogLastPage, useCatalogLocation } from '../medici/catalog';
import { canManagePatients, ownerName } from '../proprietari/common';
import { useProprietar } from '../proprietari/api';
import { animalSorts, readAnimaleParams, useAnimale } from './api';
import { AnimalForm } from './AnimalForm';
import { AnimalActions } from './AnimalActions';
import { animalColumns } from './AnimalTable';

export function Component() {
  const { utilizator } = useAuth();
  const manage = canManagePatients(utilizator?.rol);
  const { search, update, onSort } = useCatalogLocation(animalSorts);
  const params = readAnimaleParams(search);
  const query = useAnimale(params);
  const ownerQuery = useProprietar(params.proprietarId ?? null);
  const [editing, setEditing] = useState<AnimalDto | null | undefined>();
  useCatalogLastPage(query.data?.total, params.page, params.pageSize);
  return (
    <>
      <PageHeader title="Animale" description="Pacienții clinicii și fișele lor." />
      <Card>
        <ListToolbar
          search={params.search}
          onSearch={(search) => update({ search })}
          placeholder="Caută după nume, microcip sau proprietar…"
          addLabel="Adaugă animal"
          onAdd={manage ? () => setEditing(null) : undefined}
          filters={
            <>
              <SpecieSelect
                value={params.specieId ?? null}
                onChange={(id) => update({ specieId: id === null ? '' : String(id) })}
              />
              <AsyncEntitySelect
                resource="proprietari"
                label="Proprietar"
                value={params.proprietarId ?? null}
                onChange={(id) => update({ proprietarId: id === null ? '' : String(id) })}
                selectedOption={
                  ownerQuery.data
                    ? { id: ownerQuery.data.id, eticheta: ownerName(ownerQuery.data) }
                    : undefined
                }
              />
              <ActivFilter value={params.activ} onChange={(activ) => update({ activ })} />
            </>
          }
        />
        {ownerQuery.isError && (
          <ErrorState error={ownerQuery.error} onRetry={() => void ownerQuery.refetch()} />
        )}
        {query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <DataTable
            columns={animalColumns}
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
            emptyText="Nu există animale pentru criteriile selectate."
            emptyAction={
              manage ? <Button onClick={() => setEditing(null)}>Adaugă animal</Button> : undefined
            }
            actions={
              manage
                ? (animal) => <AnimalActions animal={animal} onEdit={() => setEditing(animal)} />
                : undefined
            }
          />
        )}
      </Card>
      {manage && editing !== undefined && (
        <AnimalForm
          key={editing?.id ?? 'new'}
          animal={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}
