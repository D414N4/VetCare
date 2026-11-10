import { useState } from 'react';
import { Anchor, Button, Card, Group, Skeleton, Stack, Text, Title } from '@mantine/core';
import { Link, useNavigate, useParams } from 'react-router';
import type { AnimalDto } from '@vetcare/shared';
import { useAuth } from '../../auth/useAuth';
import { EmptyState, ErrorState, PageHeader, StatusBadge } from '../../components';
import { formatPhone } from '../../utils/format';
import { AnimalForm } from '../animale/AnimalForm';
import { AnimalTable } from '../animale/AnimalTable';
import { useProprietar } from './api';
import { canManagePatients, ownerName, positiveId } from './common';
import { ProprietarForm } from './ProprietarForm';
import { ProprietarActions } from './ProprietarActions';

export function Component() {
  const id = positiveId(useParams().id);
  const query = useProprietar(id);
  const { utilizator } = useAuth();
  const manage = canManagePatients(utilizator?.rol);
  const navigate = useNavigate();
  const [editingOwner, setEditingOwner] = useState(false);
  const [editingAnimal, setEditingAnimal] = useState<AnimalDto | null | undefined>();
  if (id === null) return <EmptyState text="Identificator invalid." />;
  if (query.isPending)
    return (
      <Stack>
        <Skeleton h={40} />
        <Skeleton h={180} />
        <Skeleton h={240} />
      </Stack>
    );
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const owner = query.data;
  return (
    <div style={{ overflowWrap: 'anywhere' }}>
      <PageHeader
        title={ownerName(owner)}
        breadcrumbs={[
          <Anchor component={Link} to="/proprietari" key="list">
            Proprietari
          </Anchor>,
          ownerName(owner),
        ]}
        actions={
          manage ? (
            <Group gap="xs">
              <ProprietarActions
                proprietar={owner}
                onEdit={() => setEditingOwner(true)}
                onDeleted={() => void navigate('/proprietari')}
              />
              <Button disabled={!owner.activ} onClick={() => setEditingAnimal(null)}>
                Adaugă animal
              </Button>
            </Group>
          ) : undefined
        }
      />
      <Stack>
        <Card>
          <Stack gap="xs">
            <StatusBadge kind="activ" value={owner.activ} />
            <Text>
              <strong>Telefon: </strong>
              <Anchor href={`tel:${owner.telefon}`}>{formatPhone(owner.telefon)}</Anchor>
            </Text>
            <Text>
              <strong>Email: </strong>
              {owner.email ? <Anchor href={`mailto:${owner.email}`}>{owner.email}</Anchor> : '—'}
            </Text>
            <Text style={{ overflowWrap: 'anywhere' }}>
              <strong>Adresă: </strong>
              {owner.adresa || '—'}
            </Text>
            <Text style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              <strong>Observații: </strong>
              {owner.observatii || '—'}
            </Text>
            {!owner.activ && (
              <Text c="dimmed" size="sm">
                Proprietarul este inactiv. Reactivați-l înainte de a adăuga animale.
              </Text>
            )}
          </Stack>
        </Card>
        <Card>
          <Title order={3} mb="xs">
            Animalele proprietarului
          </Title>
          <Text c="dimmed" size="sm" mb="md">
            Sunt afișate toate animalele, inclusiv cele inactive.
          </Text>
          <AnimalTable
            animale={owner.animale}
            manage={manage}
            ownerActive={owner.activ}
            onEdit={setEditingAnimal}
          />
        </Card>
        <Card>
          <Title order={3} mb="xs">
            Facturi recente
          </Title>
          <Text c="dimmed">
            Facturile recente vor fi disponibile în F7. Istoricul facturilor nu este încă încărcat.
          </Text>
        </Card>
      </Stack>
      {manage && editingOwner && (
        <ProprietarForm proprietar={owner} onClose={() => setEditingOwner(false)} />
      )}
      {manage && editingAnimal !== undefined && (
        <AnimalForm
          key={editingAnimal?.id ?? 'new'}
          animal={editingAnimal}
          proprietar={owner}
          onClose={() => setEditingAnimal(undefined)}
        />
      )}
    </div>
  );
}
