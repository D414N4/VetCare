import { Alert, Button, Stack, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import axios from 'axios';
import { useState } from 'react';
import type { AnimalDto } from '@vetcare/shared';
import { confirmAction } from '../../components';
import { getErrorMessage } from '../../utils/errors';
import { useDeleteAnimal, useSaveAnimal } from './api';
import { ProgramareFormModal } from '../programari/ProgramareFormModal';

export function NewAppointmentButton({
  animal,
  ownerActive = true,
}: {
  animal: AnimalDto;
  ownerActive?: boolean;
}) {
  const [opened, setOpened] = useState(false);
  const inactive = !animal.activ || !ownerActive;
  return (
    <>
      <Tooltip label="Animalul sau proprietarul este inactiv." disabled={!inactive}>
        <span>
          <Button size="xs" variant="subtle" disabled={inactive} onClick={() => setOpened(true)}>
            Programare nouă
          </Button>
        </span>
      </Tooltip>
      {opened && (
        <ProgramareFormModal prefill={{ animal, ownerActive }} onClose={() => setOpened(false)} />
      )}
    </>
  );
}
export function AnimalActions({
  animal,
  onEdit,
  onDeleted,
  ownerActive,
}: {
  animal: AnimalDto;
  onEdit: () => void;
  onDeleted?: () => void;
  ownerActive?: boolean;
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
      <NewAppointmentButton animal={animal} ownerActive={ownerActive} />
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
