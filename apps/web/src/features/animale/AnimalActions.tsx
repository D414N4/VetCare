import { Alert, Button, Stack, Text, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import axios from 'axios';
import { useId, useState } from 'react';
import type { AnimalDto } from '@vetcare/shared';
import { confirmAction } from '../../components';
import { getErrorMessage } from '../../utils/errors';
import { useDeleteAnimal, useSaveAnimal } from './api';

export function NewAppointmentButton() {
  const explanationId = useId();
  return (
    <Tooltip label="Crearea programărilor va fi disponibilă în F5." multiline w={240}>
      <span>
        <Button size="xs" variant="subtle" disabled aria-describedby={explanationId}>
          Programare nouă
        </Button>
        <Text id={explanationId} size="xs" c="dimmed">
          Disponibilă în F5
        </Text>
      </span>
    </Tooltip>
  );
}
export function AnimalActions({
  animal,
  onEdit,
  onDeleted,
}: {
  animal: AnimalDto;
  onEdit: () => void;
  onDeleted?: () => void;
}) {
  const save = useSaveAnimal();
  const remove = useDeleteAnimal();
  const [deleteConflict, setDeleteConflict] = useState<string | null>(null);
  const pending = save.isPending || remove.isPending;
  return (
    <Stack gap={4}>
      <Button size="xs" variant="subtle" disabled={pending} onClick={onEdit}>
        Editează
      </Button>
      <NewAppointmentButton />
      <Button
        size="xs"
        variant="subtle"
        disabled={pending}
        color={animal.activ ? 'red' : 'teal'}
        onClick={() =>
          confirmAction({
            title: animal.activ ? 'Dezactivează animal' : 'Reactivează animal',
            message: animal.activ
              ? `Dezactivați animalul ${animal.nume}? Dacă are programări viitoare, dezactivarea va fi refuzată (BR-05).`
              : `Reactivați animalul ${animal.nume}?`,
            destructive: animal.activ,
            confirmLabel: animal.activ ? 'Dezactivează' : 'Reactivează',
            onConfirm: async () => {
              await save.mutateAsync({ id: animal.id, body: { activ: !animal.activ } });
              notifications.show({
                color: 'teal',
                message: animal.activ
                  ? 'Animalul a fost dezactivat.'
                  : 'Animalul a fost reactivat.',
              });
            },
          })
        }
      >
        {animal.activ ? 'Dezactivează' : 'Reactivează'}
      </Button>
      <Button
        size="xs"
        variant="subtle"
        color="red"
        disabled={pending}
        onClick={() =>
          confirmAction({
            title: 'Șterge animal',
            message: `Ștergeți definitiv animalul ${animal.nume}? Ștergerea este permisă doar fără programări, consultații sau vaccinări. Dacă există istoric, dezactivați animalul în schimb.`,
            confirmLabel: 'Șterge',
            onConfirm: async () => {
              setDeleteConflict(null);
              try {
                await remove.mutateAsync(animal.id);
              } catch (error) {
                if (axios.isAxiosError(error) && error.response?.status === 409) {
                  setDeleteConflict(
                    `${getErrorMessage(error)} Puteți dezactiva animalul în schimb.`,
                  );
                }
                throw error;
              }
              notifications.show({ color: 'teal', message: 'Animalul a fost șters.' });
              onDeleted?.();
            },
          })
        }
      >
        Șterge (fără istoric)
      </Button>
      {deleteConflict && (
        <Alert color="red" title="Ștergere refuzată (409)">
          {deleteConflict}
        </Alert>
      )}
    </Stack>
  );
}
