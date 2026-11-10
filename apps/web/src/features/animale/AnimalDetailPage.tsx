import { useState } from 'react';
import { Anchor, Card, SimpleGrid, Skeleton, Stack, Text, Title } from '@mantine/core';
import { Link, useNavigate, useParams } from 'react-router';
import type { AnimalDto } from '@vetcare/shared';
import { useAuth } from '../../auth/useAuth';
import { EmptyState, ErrorState, PageHeader, StatusBadge } from '../../components';
import { formatAge, formatDate, formatPhone } from '../../utils/format';
import { canManagePatients, ownerName, positiveId } from '../proprietari/common';
import { useAnimal } from './api';
import { AnimalActions } from './AnimalActions';
import { AnimalForm } from './AnimalForm';

export function PatientHeader({ animal }: { animal: AnimalDto }) {
  return (
    <Card>
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
        <Text>
          <strong>Specie: </strong>
          {animal.specie}
        </Text>
        <Text>
          <strong>Rasă: </strong>
          {animal.rasa || '—'}
        </Text>
        <Text>
          <strong>Sex: </strong>
          {animal.sex === 'M' ? 'Mascul' : 'Femelă'}
        </Text>
        <Text>
          <strong>Vârstă: </strong>
          {animal.dataNasterii ? formatAge(animal.dataNasterii) : 'Necunoscută'}
        </Text>
        <Text>
          <strong>Data nașterii: </strong>
          {animal.dataNasterii ? formatDate(animal.dataNasterii) : 'Necunoscută'}
        </Text>
        <Text>
          <strong>Sterilizat: </strong>
          {animal.sterilizat ? 'Da' : 'Nu'}
        </Text>
        <Text>
          <strong>Microcip: </strong>
          {animal.microcip || '—'}
        </Text>
        <Text>
          <strong>Culoare: </strong>
          {animal.culoare || '—'}
        </Text>
        <Text>
          <strong>Proprietar: </strong>
          <Anchor component={Link} to={`/proprietari/${animal.proprietarId}`}>
            {ownerName(animal.proprietar)}
          </Anchor>
        </Text>
        <Text>
          <strong>Telefon: </strong>
          <Anchor href={`tel:${animal.proprietar.telefon}`}>
            {formatPhone(animal.proprietar.telefon)}
          </Anchor>
        </Text>
        <div>
          <Text component="span" fw={700}>
            Stare:{' '}
          </Text>
          <StatusBadge kind="activ" value={animal.activ} />
        </div>
      </SimpleGrid>
      <Text mt="md" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
        <strong>Observații: </strong>
        {animal.observatii || '—'}
      </Text>
    </Card>
  );
}
export function Component() {
  const id = positiveId(useParams().id);
  const query = useAnimal(id);
  const { utilizator } = useAuth();
  const manage = canManagePatients(utilizator?.rol);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  if (id === null) return <EmptyState text="Identificator invalid." />;
  if (query.isPending)
    return (
      <Stack>
        <Skeleton h={40} />
        <Skeleton h={240} />
      </Stack>
    );
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const animal = query.data;
  return (
    <div style={{ overflowWrap: 'anywhere' }}>
      <PageHeader
        title={animal.nume}
        description="Fișa pacientului"
        breadcrumbs={[
          <Anchor component={Link} to="/animale" key="list">
            Animale
          </Anchor>,
          animal.nume,
        ]}
        actions={
          manage ? (
            <AnimalActions
              animal={animal}
              onEdit={() => setEditing(true)}
              onDeleted={() => void navigate('/animale')}
            />
          ) : undefined
        }
      />
      <Stack>
        <PatientHeader animal={animal} />
        {[
          'Sumar medical',
          'Consultații',
          'Vaccinări',
          'Evoluția greutății',
          'Programări viitoare',
        ].map((section) => (
          <Card key={section}>
            <Title order={3} mb="xs">
              {section}
            </Title>
            <Text c="dimmed">
              Această secțiune a raportului R1 va fi disponibilă în F8. Datele nu sunt încă
              încărcate.
            </Text>
          </Card>
        ))}
        <Text c="dimmed" size="sm">
          Exportul PDF al fișei pacientului va fi disponibil în F8.
        </Text>
      </Stack>
      {manage && editing && <AnimalForm animal={animal} onClose={() => setEditing(false)} />}
    </div>
  );
}
