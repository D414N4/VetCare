import { useState, type ReactNode } from 'react';
import { Button, Group, Modal, Stack, Text, Textarea } from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifyError } from '../utils/errors';

export interface ConfirmActionOptions {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: (reason?: string) => void | Promise<void>;
  withReason?: boolean;
  validateReason?: (reason: string) => string | undefined;
}
function Confirmation({ options, close }: { options: ConfirmActionOptions; close: () => void }) {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const reasonError = !reason.trim()
    ? 'Motivul este obligatoriu.'
    : options.validateReason?.(reason.trim());
  return (
    <Stack>
      <Text component="div">{options.message}</Text>
      {options.withReason && (
        <Textarea
          required
          label="Motiv"
          value={reason}
          onChange={(event) => setReason(event.currentTarget.value)}
          error={submitted ? reasonError : undefined}
        />
      )}
      <Group justify="end">
        <Button variant="default" disabled={loading} onClick={close}>
          Anulează
        </Button>
        <Button
          color={options.destructive === false ? 'teal' : 'red'}
          loading={loading}
          onClick={async () => {
            setSubmitted(true);
            if (options.withReason && reasonError) return;
            setLoading(true);
            try {
              await options.onConfirm(reason.trim() || undefined);
              close();
            } catch (error) {
              notifyError(error);
            } finally {
              setLoading(false);
            }
          }}
        >
          {options.confirmLabel ?? 'Confirmă'}
        </Button>
      </Group>
    </Stack>
  );
}
export function confirmAction(options: ConfirmActionOptions) {
  if (!options.withReason) {
    let pending = false;
    const color = options.destructive === false ? 'teal' : 'red';
    const id = modals.openConfirmModal({
      title: options.title,
      children: <Text component="div">{options.message}</Text>,
      labels: { confirm: options.confirmLabel ?? 'Confirmă', cancel: 'Anulează' },
      confirmProps: { color },
      closeOnConfirm: false,
      closeOnClickOutside: false,
      closeOnEscape: false,
      withCloseButton: false,
      onConfirm: async () => {
        if (pending) return;
        pending = true;
        modals.updateModal({
          modalId: id,
          confirmProps: { color, loading: true },
          cancelProps: { disabled: true },
        });
        try {
          await options.onConfirm();
          modals.close(id);
        } catch (error) {
          notifyError(error);
        } finally {
          pending = false;
          modals.updateModal({
            modalId: id,
            confirmProps: { color, loading: false },
            cancelProps: { disabled: false },
          });
        }
      },
    });
    return;
  }
  const id = modals.open({
    title: options.title,
    closeOnClickOutside: false,
    closeOnEscape: false,
    withCloseButton: false,
    children: <Confirmation options={options} close={() => modals.close(id)} />,
  });
}
export const ConfirmAction = confirmAction;
export function DirtyCloseModal({
  opened,
  onCancel,
  onConfirm,
}: {
  opened: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal opened={opened} onClose={onCancel} title="Modificări nesalvate" centered>
      <Text>Aveți modificări nesalvate. Închideți fără să salvați?</Text>
      <Group justify="end" mt="md">
        <Button variant="default" onClick={onCancel}>
          Continuă editarea
        </Button>
        <Button color="red" onClick={onConfirm}>
          Închide fără salvare
        </Button>
      </Group>
    </Modal>
  );
}
