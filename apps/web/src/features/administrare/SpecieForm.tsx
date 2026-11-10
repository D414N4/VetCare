import { Button, Fieldset, Group, Modal, Stack, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import type { SpecieDto } from '@vetcare/shared';
import { useSaveSpecie } from '../../api/specii';
import { useDirtyGuard } from '../../components';
import { applyFormErrors } from '../../utils/errors';
import { closeCatalogForm, validateLength } from '../medici/catalog';

export const validateSpecieName = (value: string) =>
  validateLength(value, 2, 50, 'Denumirea trebuie să aibă între 2 și 50 de caractere.');
export function SpecieForm({ specie, onClose }: { specie: SpecieDto | null; onClose: () => void }) {
  const mutation = useSaveSpecie();
  const form = useForm({
    initialValues: { denumire: specie?.denumire ?? '' },
    validate: { denumire: validateSpecieName },
  });
  const guard = useDirtyGuard(form.isDirty());
  const close = () => {
    if (!mutation.isPending) closeCatalogForm(form.isDirty(), onClose);
  };
  return (
    <>
      <Modal
        opened
        size="sm"
        title={specie ? 'Editează specie' : 'Adaugă specie'}
        onClose={close}
        closeOnEscape={!mutation.isPending}
        closeOnClickOutside={!mutation.isPending}
        withCloseButton={!mutation.isPending}
      >
        <form
          noValidate
          onSubmit={form.onSubmit(async (values) => {
            try {
              await mutation.mutateAsync({
                ...(specie ? { id: specie.id } : {}),
                denumire: values.denumire.trim(),
              });
              notifications.show({ color: 'teal', message: 'Specia a fost salvată.' });
              onClose();
            } catch (error) {
              applyFormErrors(form, error);
            }
          })}
        >
          <Fieldset disabled={mutation.isPending} variant="unstyled">
            <Stack>
              <TextInput
                label="Denumire"
                required
                maxLength={50}
                data-autofocus
                {...form.getInputProps('denumire')}
              />
              <Group justify="end">
                <Button variant="default" onClick={close}>
                  Anulează
                </Button>
                <Button type="submit" loading={mutation.isPending}>
                  Salvează
                </Button>
              </Group>
            </Stack>
          </Fieldset>
        </form>
      </Modal>
      {guard}
    </>
  );
}
