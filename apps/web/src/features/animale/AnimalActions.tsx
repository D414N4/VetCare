import { Alert, Button, Stack, Tooltip, type ButtonProps } from '@mantine/core';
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
  size = 'xs',
  variant = 'subtle',
}: {
  animal: AnimalDto;
  ownerActive?: boolean;
  size?: ButtonProps['size'];
  variant?: ButtonProps['variant'];
}) {
  const [opened, setOpened] = useState(false);
  const inactive = !animal.activ || !ownerActive;
  return (
    <>
      <Tooltip label="Animalul sau proprietarul este inactiv." disabled={!inactive}>
        <span>
          <Button size={size} variant={variant} disabled={inactive} onClick={() => setOpened(true)}>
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
/** Dezactivarea / reactivarea și ștergerea animalului, cu confirmare (M2, BR-05). */
export function useAnimalLifecycle(animal: AnimalDto, onDeleted?: () => void) {
  const save = useSaveAnimal();
  const remove = useDeleteAnimal();
  const [deleteConflict, setDeleteConflict] = useState<string | null>(null);
  const toggleActive = () =>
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
          message: animal.activ ? 'Animalul a fost dezactivat.' : 'Animalul a fost reactivat.',
        });
      },
    });
  const deleteAnimal = () =>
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
            setDeleteConflict(`${getErrorMessage(error)} Puteți dezactiva animalul în schimb.`);
          }
          throw error;
        }
        notifications.show({ color: 'teal', message: 'Animalul a fost șters.' });
        onDeleted?.();
      },
    });
  return {
    pending: save.isPending || remove.isPending,
    deleteConflict,
    toggleActive,
    deleteAnimal,
  };
}
export function AnimalLifecycleButtons({
  animal,
  lifecycle,
}: {
  animal: AnimalDto;
  lifecycle: ReturnType<typeof useAnimalLifecycle>;
}) {
  return (
    <>
      <Button
        size="xs"
        variant="subtle"
        disabled={lifecycle.pending}
        color={animal.activ ? 'red' : 'teal'}
        onClick={lifecycle.toggleActive}
      >
        {animal.activ ? 'Dezactivează' : 'Reactivează'}
      </Button>
      <Button
        size="xs"
        variant="subtle"
        color="red"
        disabled={lifecycle.pending}
        onClick={lifecycle.deleteAnimal}
      >
        Șterge (fără istoric)
      </Button>
    </>
  );
}
export function DeleteConflictAlert({ message }: { message: string | null }) {
  return message ? (
    <Alert color="red" title="Ștergere refuzată (409)">
      {message}
    </Alert>
  ) : null;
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
  const lifecycle = useAnimalLifecycle(animal, onDeleted);
  return (
    <Stack gap={4}>
      <Button size="xs" variant="subtle" disabled={lifecycle.pending} onClick={onEdit}>
        Editează
      </Button>
      <NewAppointmentButton animal={animal} ownerActive={ownerActive} />
      <AnimalLifecycleButtons animal={animal} lifecycle={lifecycle} />
      <DeleteConflictAlert message={lifecycle.deleteConflict} />
    </Stack>
  );
}
