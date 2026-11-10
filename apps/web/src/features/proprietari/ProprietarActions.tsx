import { Button } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import type { ProprietarDto } from '@vetcare/shared';
import { confirmAction } from '../../components';
import { ownerName } from './common';
import { useDeleteProprietar, useSaveProprietar } from './api';

export function ProprietarActions({
  proprietar,
  onEdit,
  onDeleted,
}: {
  proprietar: ProprietarDto;
  onEdit: () => void;
  onDeleted?: () => void;
}) {
  const save = useSaveProprietar();
  const remove = useDeleteProprietar();
  const pending = save.isPending || remove.isPending;
  return (
    <>
      <Button size="xs" variant="subtle" disabled={pending} onClick={onEdit}>
        Editează
      </Button>
      <Button
        size="xs"
        variant="subtle"
        color={proprietar.activ ? 'red' : 'teal'}
        disabled={pending}
        onClick={() =>
          confirmAction({
            title: proprietar.activ ? 'Dezactivează proprietar' : 'Reactivează proprietar',
            message: proprietar.activ
              ? `Dezactivați proprietarul ${ownerName(proprietar)}? Dacă animalele sale au programări viitoare, dezactivarea va fi refuzată (BR-05).`
              : `Reactivați proprietarul ${ownerName(proprietar)}?`,
            destructive: proprietar.activ,
            confirmLabel: proprietar.activ ? 'Dezactivează' : 'Reactivează',
            onConfirm: async () => {
              await save.mutateAsync({ id: proprietar.id, body: { activ: !proprietar.activ } });
              notifications.show({
                color: 'teal',
                message: proprietar.activ
                  ? 'Proprietarul a fost dezactivat.'
                  : 'Proprietarul a fost reactivat.',
              });
            },
          })
        }
      >
        {proprietar.activ ? 'Dezactivează' : 'Reactivează'}
      </Button>
      {proprietar.nrAnimale === 0 && (
        <Button
          size="xs"
          variant="subtle"
          color="red"
          disabled={pending}
          onClick={() =>
            confirmAction({
              title: 'Șterge proprietar',
              message: `Ștergeți definitiv proprietarul ${ownerName(proprietar)}?`,
              confirmLabel: 'Șterge',
              onConfirm: async () => {
                await remove.mutateAsync(proprietar.id);
                notifications.show({ color: 'teal', message: 'Proprietarul a fost șters.' });
                onDeleted?.();
              },
            })
          }
        >
          Șterge
        </Button>
      )}
    </>
  );
}
