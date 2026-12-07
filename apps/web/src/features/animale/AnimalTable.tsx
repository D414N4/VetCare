import { Anchor, Table } from '@mantine/core';
import { Link } from 'react-router';
import type { AnimalDto } from '@vetcare/shared';
import { EmptyState, StatusBadge, type DataColumn } from '../../components';
import { formatAge, formatPhone } from '../../utils/format';
import { ownerName } from '../proprietari/common';
import { AnimalActions } from './AnimalActions';

export const animalColumns: DataColumn<AnimalDto>[] = [
  {
    key: 'nume',
    header: 'Nume',
    sortable: true,
    render: (animal) => (
      <Anchor component={Link} to={`/animale/${animal.id}`}>
        {animal.nume}
      </Anchor>
    ),
  },
  { key: 'specie', header: 'Specie', sortable: true },
  { key: 'rasa', header: 'Rasă', hiddenBelow: 'md', render: (animal) => animal.rasa || '—' },
  {
    key: 'sex',
    header: 'Sex',
    hiddenBelow: 'md',
    render: (animal) => (animal.sex === 'M' ? 'Mascul' : 'Femelă'),
  },
  {
    key: 'dataNasterii',
    header: 'Vârstă',
    hiddenBelow: 'lg',
    sortable: true,
    render: (animal) => (animal.dataNasterii ? formatAge(animal.dataNasterii) : 'Necunoscută'),
  },
  {
    key: 'microcip',
    header: 'Microcip',
    hiddenBelow: 'lg',
    render: (animal) => animal.microcip || '—',
  },
  {
    key: 'proprietar',
    header: 'Proprietar',
    sortable: true,
    render: (animal) => (
      <>
        <Anchor component={Link} to={`/proprietari/${animal.proprietarId}`}>
          {ownerName(animal.proprietar)}
        </Anchor>
        <br />
        <Anchor href={`tel:${animal.proprietar.telefon}`}>
          {formatPhone(animal.proprietar.telefon)}
        </Anchor>
      </>
    ),
  },
  {
    key: 'activ',
    header: 'Stare',
    hiddenBelow: 'md',
    render: (animal) => <StatusBadge kind="activ" value={animal.activ} />,
  },
];

export function AnimalTable({
  animale,
  manage,
  onEdit,
  ownerActive,
}: {
  animale: AnimalDto[];
  manage: boolean;
  onEdit: (animal: AnimalDto) => void;
  ownerActive?: boolean;
}) {
  const columns = animalColumns.filter((column) => column.key !== 'proprietar');
  if (!animale.length) return <EmptyState text="Acest proprietar nu are animale înregistrate." />;
  return (
    <Table.ScrollContainer minWidth={720}>
      <Table highlightOnHover verticalSpacing="sm">
        <Table.Thead>
          <Table.Tr>
            {columns.map((column) => (
              <Table.Th key={column.key}>{column.header}</Table.Th>
            ))}
            {manage && <Table.Th>Acțiuni</Table.Th>}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {animale.map((animal) => (
            <Table.Tr key={animal.id}>
              {columns.map((column) => (
                <Table.Td key={column.key}>
                  {column.render ? column.render(animal) : String(animal[column.key] ?? '—')}
                </Table.Td>
              ))}
              {manage && (
                <Table.Td>
                  <AnimalActions
                    animal={animal}
                    ownerActive={ownerActive}
                    onEdit={() => onEdit(animal)}
                  />
                </Table.Td>
              )}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
