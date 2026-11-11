import { useState, type ReactNode } from 'react';
import {
  Alert,
  Anchor,
  Button,
  Card,
  Group,
  SimpleGrid,
  Skeleton,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { Link, useParams } from 'react-router';
import { LINII_FACTURA_INDISPONIBILE, METODA_PLATA_LABELS } from '@vetcare/shared';
import { useAuth } from '../../auth/useAuth';
import { DateText, EmptyState, ErrorState, PageHeader, StatusBadge } from '../../components';
import {
  formatDateTime,
  formatMedic,
  formatMoney,
  formatNumber,
  formatPhone,
} from '../../utils/format';
import { ownerName, positiveId } from '../proprietari/common';
import { useFactura } from './api';
import { canCancel, canPay } from './common';
import { IncaseazaModal, PdfButton, useCancelInvoice } from './FacturaActions';

function InfoCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card withBorder>
      <Stack gap={2}>
        <Text fw={700}>{title}</Text>
        {children}
      </Stack>
    </Card>
  );
}

export function Component() {
  const id = positiveId(useParams().id);
  const { utilizator } = useAuth();
  const query = useFactura(id);
  const cancel = useCancelInvoice();
  const [paying, setPaying] = useState(false);
  if (id === null) return <EmptyState text="Identificator invalid." />;
  if (query.isPending)
    return (
      <Stack>
        <Skeleton h={40} />
        <Skeleton h={120} />
        <Skeleton h={240} />
      </Stack>
    );
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const factura = query.data;
  return (
    <div style={{ overflowWrap: 'anywhere' }}>
      <PageHeader
        title={`Factura ${factura.numar}`}
        breadcrumbs={[
          <Anchor component={Link} to="/facturi" key="list">
            Facturi
          </Anchor>,
          factura.numar,
        ]}
        actions={
          <Group gap="xs">
            {canPay(utilizator?.rol, factura.status) && (
              <Button color="teal" onClick={() => setPaying(true)}>
                Încasează
              </Button>
            )}
            <PdfButton factura={factura} size="sm" label="Descarcă PDF" />
            {canCancel(utilizator?.rol, factura.status) && (
              <Button color="red" variant="light" onClick={() => cancel(factura)}>
                Anulează factura
              </Button>
            )}
          </Group>
        }
      />
      <Stack>
        <Group gap="sm">
          <StatusBadge kind="factura" value={factura.status} />
          <Text>
            Emisă la <DateText value={factura.dataEmiterii} format="datetime" />
          </Text>
        </Group>
        {factura.status === 'platita' && factura.metodaPlata && factura.dataPlatii && (
          <Alert color="teal" title="Factură încasată">
            {METODA_PLATA_LABELS[factura.metodaPlata]} — {formatDateTime(factura.dataPlatii)}
          </Alert>
        )}
        {factura.status === 'anulata' && (
          <Alert color="gray" title="Factură anulată" style={{ whiteSpace: 'pre-wrap' }}>
            Motiv: {factura.motivAnulare ?? '—'}
          </Alert>
        )}
        <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }}>
          <InfoCard title="Client">
            <Anchor component={Link} to={`/proprietari/${factura.proprietar.id}`}>
              {ownerName(factura.proprietar)}
            </Anchor>
            <Anchor href={`tel:${factura.proprietar.telefon}`} size="sm">
              {formatPhone(factura.proprietar.telefon)}
            </Anchor>
          </InfoCard>
          <InfoCard title="Pacient">
            <Anchor component={Link} to={`/animale/${factura.animal.id}`}>
              {factura.animal.nume}
            </Anchor>
            <Text size="sm">{factura.animal.specie}</Text>
          </InfoCard>
          <InfoCard title="Medic">
            <Text>{formatMedic(factura.medic)}</Text>
          </InfoCard>
          <InfoCard title="Consultație">
            <Anchor component={Link} to={`/consultatii/${factura.consultatie.id}`}>
              {formatDateTime(factura.consultatie.dataOra)}
            </Anchor>
            <Text size="sm">Diagnostic: {factura.consultatie.diagnostic ?? '—'}</Text>
          </InfoCard>
        </SimpleGrid>
        <Card withBorder>
          <Title order={4} mb="sm">
            Linii factură
          </Title>
          {factura.linii.length === 0 && (
            <Alert color="gray" mb="sm">
              {LINII_FACTURA_INDISPONIBILE}
            </Alert>
          )}
          <Table.ScrollContainer minWidth={560}>
            <Table verticalSpacing="sm" style={{ fontVariantNumeric: 'tabular-nums' }}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Denumire</Table.Th>
                  <Table.Th>U.M.</Table.Th>
                  <Table.Th ta="right">Cantitate</Table.Th>
                  <Table.Th ta="right">Preț unitar</Table.Th>
                  <Table.Th ta="right">Valoare</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {factura.linii.map((linie, index) => (
                  <Table.Tr key={`${linie.tip}-${index}`}>
                    <Table.Td>{linie.denumire}</Table.Td>
                    <Table.Td>{linie.unitate}</Table.Td>
                    <Table.Td ta="right">{formatNumber(linie.cantitate)}</Table.Td>
                    <Table.Td ta="right">{formatMoney(linie.pretUnitar)}</Table.Td>
                    <Table.Td ta="right">{formatMoney(linie.valoare)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
              <Table.Tfoot>
                <Table.Tr>
                  <Table.Th colSpan={4} ta="right">
                    Total
                  </Table.Th>
                  <Table.Th ta="right">
                    <Text fw={700} size="lg">
                      {formatMoney(factura.total)}
                    </Text>
                  </Table.Th>
                </Table.Tr>
              </Table.Tfoot>
            </Table>
          </Table.ScrollContainer>
        </Card>
      </Stack>
      {paying && <IncaseazaModal factura={factura} onClose={() => setPaying(false)} />}
    </div>
  );
}
