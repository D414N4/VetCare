import { Button, Fieldset, Group, Stack, Textarea, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { MESAJ_NUME, MESAJ_TELEFON, REGEX_TELEFON, type ProprietarDto } from '@vetcare/shared';
import { FormDrawer } from '../../components';
import { validateEmail } from '../../utils/validation';
import { applyFormErrors } from '../../utils/errors';
import { closeCatalogForm, optionalText, validateLength } from '../medici/catalog';
import { useSaveProprietar, type CreateProprietarBody } from './api';

export type ProprietarFormValues = {
  nume: string;
  prenume: string;
  telefon: string;
  email: string;
  adresa: string;
  observatii: string;
};
export const proprietarValidators = {
  nume: (value: string) => validateLength(value, 2, 60, MESAJ_NUME),
  prenume: (value: string) => validateLength(value, 2, 60, MESAJ_NUME),
  telefon: (value: string) => (REGEX_TELEFON.test(value.replace(/\s/g, '')) ? null : MESAJ_TELEFON),
  email: (value: string) => (value.trim() ? validateEmail(value) : null),
  adresa: (value: string) =>
    value.trim().length <= 255 ? null : 'Adresa poate avea cel mult 255 de caractere.',
  observatii: (value: string) =>
    value.trim().length <= 2000 ? null : 'Observațiile pot avea cel mult 2000 de caractere.',
};
export const toProprietarBody = (values: ProprietarFormValues): CreateProprietarBody => ({
  nume: values.nume.trim(),
  prenume: values.prenume.trim(),
  telefon: values.telefon.replace(/\s/g, ''),
  email: optionalText(values.email.toLowerCase()),
  adresa: optionalText(values.adresa),
  observatii: optionalText(values.observatii),
});
export function ProprietarForm({
  proprietar,
  onClose,
}: {
  proprietar: ProprietarDto | null;
  onClose: () => void;
}) {
  const mutation = useSaveProprietar();
  const form = useForm<ProprietarFormValues>({
    initialValues: {
      nume: proprietar?.nume ?? '',
      prenume: proprietar?.prenume ?? '',
      telefon: proprietar?.telefon ?? '',
      email: proprietar?.email ?? '',
      adresa: proprietar?.adresa ?? '',
      observatii: proprietar?.observatii ?? '',
    },
    validate: proprietarValidators,
  });
  return (
    <FormDrawer
      opened
      title={proprietar ? 'Editează proprietar' : 'Adaugă proprietar'}
      dirty={form.isDirty()}
      loading={mutation.isPending}
      onClose={onClose}
    >
      <form
        noValidate
        onSubmit={form.onSubmit(async (values) => {
          try {
            const body = toProprietarBody(values);
            await mutation.mutateAsync(proprietar ? { id: proprietar.id, body } : { body });
            notifications.show({ color: 'teal', message: 'Proprietarul a fost salvat.' });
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
              label="Telefon"
              type="tel"
              placeholder="07xx xxx xxx"
              required
              {...form.getInputProps('telefon')}
            />
            <TextInput
              label="Email"
              type="email"
              maxLength={120}
              {...form.getInputProps('email')}
            />
            <TextInput label="Adresă" maxLength={255} {...form.getInputProps('adresa')} />
            <Textarea
              label="Observații"
              autosize
              minRows={3}
              maxLength={2000}
              {...form.getInputProps('observatii')}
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
