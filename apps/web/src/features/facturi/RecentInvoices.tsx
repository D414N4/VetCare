import { Anchor, Skeleton, Table, Text } from '@mantine/core';
import { Link } from 'react-router';
import { DateText, ErrorState, StatusBadge } from '../../components';
import { formatMoney } from '../../utils/format';
import { useFacturiProprietar } from './api';

export function RecentInvoices({ proprietarId }: { proprietarId: number }) {
  const query = useFacturiProprietar(proprietarId);
  if (query.isPending) return <Skeleton h={80} />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (query.data.items.length === 0) return <Text c="dimmed">Nu există facturi.</Text>;
  return (
    <Table.ScrollContainer minWidth={420}>
      <Table verticalSpacing="xs" style={{ fontVariantNumeric: 'tabular-nums' }}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Număr</Table.Th>
            <Table.Th>Data</Table.Th>
            <Table.Th ta="right">Total</Table.Th>
            <Table.Th>Status</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {query.data.items.map((factura) => (
            <Table.Tr key={factura.id}>
              <Table.Td>
                <Anchor component={Link} to={`/facturi/${factura.id}`}>
                  {factura.numar}
                </Anchor>
              </Table.Td>
              <Table.Td>
                <DateText value={factura.dataEmiterii} />
              </Table.Td>
              <Table.Td ta="right">{formatMoney(factura.total)}</Table.Td>
              <Table.Td>
                <StatusBadge kind="factura" value={factura.status} />
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
