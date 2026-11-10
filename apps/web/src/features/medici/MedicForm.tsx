import { Button, Fieldset, Group, Stack, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { MESAJ_NUME, MESAJ_TELEFON, REGEX_TELEFON, type MedicDto } from '@vetcare/shared';
import { useSaveMedic, type CreateMedicBody } from '../../api/medici';
import { FormDrawer } from '../../components';
import { applyFormErrors } from '../../utils/errors';
import { validateEmail } from '../../utils/validation';
import { closeCatalogForm, optionalText, validateLength } from './catalog';

export interface MedicFormValues {
  nume: string;
  prenume: string;
  specializare: string;
  telefon: string;
  email: string;
}
export const medicValidators = {
  nume: (value: string) => validateLength(value, 2, 60, MESAJ_NUME),
  prenume: (value: string) => validateLength(value, 2, 60, MESAJ_NUME),
  specializare: (value: string) =>
    value.trim().length <= 100 ? null : 'Specializarea poate avea cel mult 100 de caractere.',
  telefon: (value: string) =>
    !value.trim() || REGEX_TELEFON.test(value.replace(/\s/g, '')) ? null : MESAJ_TELEFON,
  email: (value: string) => (!value.trim() ? null : validateEmail(value)),
};
export const toMedicBody = (values: MedicFormValues): CreateMedicBody => ({
  nume: values.nume.trim(),
  prenume: values.prenume.trim(),
  specializare: optionalText(values.specializare),
  telefon: optionalText(values.telefon.replace(/\s/g, '')),
  email: optionalText(values.email.toLowerCase()),
});
export function MedicForm({ medic, onClose }: { medic: MedicDto | null; onClose: () => void }) {
  const mutation = useSaveMedic();
  const form = useForm<MedicFormValues>({
    initialValues: {
      nume: medic?.nume ?? '',
      prenume: medic?.prenume ?? '',
      specializare: medic?.specializare ?? '',
      telefon: medic?.telefon ?? '',
      email: medic?.email ?? '',
    },
    validate: medicValidators,
  });
  return (
    <FormDrawer
      opened
      title={medic ? 'Editează medic' : 'Adaugă medic'}
      dirty={form.isDirty()}
      loading={mutation.isPending}
      onClose={onClose}
    >
      <form
        noValidate
        onSubmit={form.onSubmit(async (values) => {
          try {
            const body = toMedicBody(values);
            await mutation.mutateAsync(medic ? { id: medic.id, body } : { body });
            notifications.show({ color: 'teal', message: 'Medicul a fost salvat.' });
            onClose();
          } catch (error) {
            applyFormErrors(form, error);
          }
        })}
      >
        <Fieldset disabled={mutation.isPending} variant="unstyled">
          <Stack>
            <TextInput label="Nume" required maxLength={60} {...form.getInputProps('nume')} />
            <TextInput label="Prenume" required maxLength={60} {...form.getInputProps('prenume')} />
            <TextInput
              label="Specializare"
              maxLength={100}
              {...form.getInputProps('specializare')}
            />
            <TextInput label="Telefon" type="tel" {...form.getInputProps('telefon')} />
            <TextInput
              label="Email"
              type="email"
              maxLength={120}
              {...form.getInputProps('email')}
            />
            <Group justify="end">
              <Button variant="default" onClick={() => closeCatalogForm(form.isDirty(), onClose)}>
                Anulează
              </Button>
              <Button type="submit" loading={mutation.isPending}>
                Salvează
              </Button>
            </Group>
          </Stack>
        </Fieldset>
      </form>
    </FormDrawer>
  );
}
