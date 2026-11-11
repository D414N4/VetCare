import { useState } from 'react';
import { Button, Group, Modal, SegmentedControl, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useNavigate } from 'react-router';
import { METODA_PLATA_LABELS, type MetodaPlata } from '@vetcare/shared';
import { confirmAction } from '../../components';
import { notifyError } from '../../utils/errors';
import { formatMoney } from '../../utils/format';
import { downloadFacturaPdf, useFacturaMutation } from './api';
import { CANCEL_NOTE, cancelReasonError, paymentMethods } from './common';

export interface PayTarget {
  id: number;
  numar: string;
  total: number;
}

export function IncaseazaModal({ factura, onClose }: { factura: PayTarget; onClose: () => void }) {
  const mutation = useFacturaMutation();
  const [metoda, setMetoda] = useState<MetodaPlata>('numerar');
  return (
    <Modal
      opened
      onClose={onClose}
      title={`Încasează factura ${factura.numar}`}
      closeOnClickOutside={!mutation.isPending}
      closeOnEscape={!mutation.isPending}
    >
      <Stack>
        <Stack gap={4}>
          <Text size="sm" fw={500} id="metoda-plata">
            Metoda de plată{' '}
            <Text span c="red">
              *
            </Text>
          </Text>
          <SegmentedControl
            aria-labelledby="metoda-plata"
            fullWidth
            value={metoda}
            onChange={(value) => setMetoda(value as MetodaPlata)}
            data={paymentMethods.map((value) => ({ value, label: METODA_PLATA_LABELS[value] }))}
          />
        </Stack>
        <Group justify="space-between">
          <Text>Total de încasat</Text>
          <Text fw={700} size="xl">
            {formatMoney(factura.total)}
          </Text>
        </Group>
        <Group justify="end">
          <Button variant="default" disabled={mutation.isPending} onClick={onClose}>
            Anulează
          </Button>
          <Button
            color="teal"
            loading={mutation.isPending}
            onClick={async () => {
              try {
                await mutation.mutateAsync({
                  kind: 'plateste',
                  id: factura.id,
                  metodaPlata: metoda,
                });
                notifications.show({ color: 'teal', message: 'Factura a fost încasată.' });
                onClose();
              } catch (error) {
                notifyError(error);
              }
            }}
          >
            Încasează
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

export function useCancelInvoice() {
  const mutation = useFacturaMutation();
  return (factura: PayTarget) =>
    confirmAction({
      title: `Anulează factura ${factura.numar}`,
      confirmLabel: 'Anulează factura',
      withReason: true,
      validateReason: cancelReasonError,
      message: CANCEL_NOTE,
      onConfirm: async (motiv) => {
        await mutation.mutateAsync({ kind: 'anuleaza', id: factura.id, motiv: motiv ?? '' });
        notifications.show({ color: 'teal', message: 'Factura a fost anulată.' });
      },
    });
}

export function useIssueInvoice() {
  const mutation = useFacturaMutation();
  const navigate = useNavigate();
  const issue = async (consultatieId: number) => {
    try {
      const factura = await mutation.mutateAsync({ kind: 'emite', consultatieId });
      notifications.show({ color: 'teal', message: `Factura ${factura.numar} a fost emisă.` });
      await navigate(`/facturi/${factura.id}`);
    } catch (error) {
      notifyError(error);
    }
  };
  const pendingId =
    mutation.isPending && mutation.variables.kind === 'emite'
      ? mutation.variables.consultatieId
      : null;
  return { issue, pending: mutation.isPending, pendingId };
}

export function PdfButton({
  factura,
  size = 'xs',
  label = 'PDF',
}: {
  factura: Pick<PayTarget, 'id' | 'numar'>;
  size?: 'xs' | 'sm';
  label?: string;
}) {
  const [loading, setLoading] = useState(false);
  return (
    <Button
      variant="light"
      size={size}
      loading={loading}
      onClick={async () => {
        setLoading(true);
        try {
          await downloadFacturaPdf(factura.id, factura.numar);
        } catch (error) {
          notifyError(error);
        } finally {
          setLoading(false);
        }
      }}
    >
      {label}
    </Button>
  );
}
