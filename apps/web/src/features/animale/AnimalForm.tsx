import {
  Button,
  Fieldset,
  Group,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import {
  MESAJ_MICROCIP,
  REGEX_MICROCIP,
  type AnimalDto,
  type ProprietarRef,
  type Sex,
} from '@vetcare/shared';
import { AsyncEntitySelect, FormDrawer, SpecieSelect } from '../../components';
import { clinicNow, dayjs } from '../../utils/dates';
import { formatAge, formatPhone } from '../../utils/format';
import { applyFormErrors } from '../../utils/errors';
import { closeCatalogForm, optionalText, validateLength } from '../medici/catalog';
import { ownerName } from '../proprietari/common';
import { useSaveAnimal, type CreateAnimalBody, type UpdateAnimalBody } from './api';

export type AnimalFormValues = {
  proprietarId: number | null;
  specieId: number | null;
  nume: string;
  rasa: string;
  sex: Sex;
  dataNasterii: string | null;
  culoare: string;
  microcip: string;
  sterilizat: boolean;
  observatii: string;
};
export const validateBirthDate = (
  value: string | null,
  today = clinicNow().format('YYYY-MM-DD'),
) => {
  if (!value) return null;
  if (!dayjs(value, 'YYYY-MM-DD', true).isValid()) return 'Data nașterii nu este validă.';
  return value <= today ? null : 'Data nașterii nu poate fi în viitor.';
};
export const animalValidators = {
  proprietarId: (value: number | null) =>
    value && value > 0 ? null : 'Selectați un proprietar activ.',
  specieId: (value: number | null) => (value && value > 0 ? null : 'Selectați o specie.'),
  nume: (value: string) =>
    validateLength(value, 1, 60, 'Numele trebuie să aibă între 1 și 60 de caractere.'),
  rasa: (value: string) =>
    value.trim().length <= 80 ? null : 'Rasa poate avea cel mult 80 de caractere.',
  sex: (value: string) => (value === 'M' || value === 'F' ? null : 'Selectați sexul animalului.'),
  dataNasterii: (value: string | null) => validateBirthDate(value),
  culoare: (value: string) =>
    value.trim().length <= 60 ? null : 'Culoarea poate avea cel mult 60 de caractere.',
  microcip: (value: string) =>
    !value.trim() || REGEX_MICROCIP.test(value.trim()) ? null : MESAJ_MICROCIP,
  observatii: (value: string) =>
    value.trim().length <= 2000 ? null : 'Observațiile pot avea cel mult 2000 de caractere.',
};
export function toAnimalBody(values: AnimalFormValues): CreateAnimalBody {
  if (values.proprietarId === null || values.specieId === null)
    throw new Error('Selectați proprietarul și specia.');
  return {
    proprietarId: values.proprietarId,
    specieId: values.specieId,
    nume: values.nume.trim(),
    rasa: optionalText(values.rasa),
    sex: values.sex,
    dataNasterii: values.dataNasterii || null,
    culoare: optionalText(values.culoare),
    microcip: optionalText(values.microcip),
    sterilizat: values.sterilizat,
    observatii: optionalText(values.observatii),
  };
}
export function toAnimalUpdateBody(
  values: AnimalFormValues,
  animal: Pick<AnimalDto, 'proprietarId'>,
): UpdateAnimalBody {
  const body: UpdateAnimalBody = toAnimalBody(values);
  // An unchanged historical owner may be inactive; only new assignments require an active owner.
  if (body.proprietarId === animal.proprietarId) delete body.proprietarId;
  return body;
}
export function AnimalForm({
  animal,
  proprietar,
  onClose,
}: {
  animal: AnimalDto | null;
  proprietar?: ProprietarRef;
  onClose: () => void;
}) {
  const mutation = useSaveAnimal();
  const currentOwner = proprietar ?? animal?.proprietar;
  const form = useForm<AnimalFormValues>({
    initialValues: {
      proprietarId: currentOwner?.id ?? null,
      specieId: animal?.specieId ?? null,
      nume: animal?.nume ?? '',
      rasa: animal?.rasa ?? '',
      sex: animal?.sex ?? 'M',
      dataNasterii: animal?.dataNasterii ?? null,
      culoare: animal?.culoare ?? '',
      microcip: animal?.microcip ?? '',
      sterilizat: animal?.sterilizat ?? false,
      observatii: animal?.observatii ?? '',
    },
    validate: animalValidators,
  });
  return (
    <FormDrawer
      opened
      title={animal ? 'Editează animal' : 'Adaugă animal'}
      dirty={form.isDirty()}
      loading={mutation.isPending}
      onClose={onClose}
    >
      <form
        noValidate
        onSubmit={form.onSubmit(async (values) => {
          try {
            await mutation.mutateAsync(
              animal
                ? { id: animal.id, body: toAnimalUpdateBody(values, animal) }
                : { body: toAnimalBody(values) },
            );
            notifications.show({ color: 'teal', message: 'Animalul a fost salvat.' });
            onClose();
          } catch (error) {
            applyFormErrors(form, error);
          }
        })}
      >
        <Fieldset variant="unstyled" disabled={mutation.isPending}>
          <Stack>
            <AsyncEntitySelect
              resource="proprietari"
              label="Proprietar"
              required
              disabled={!!proprietar}
              description={
                proprietar
                  ? 'Proprietarul este precompletat și nu poate fi schimbat aici.'
                  : undefined
              }
              selectedOption={
                currentOwner && currentOwner.id === form.values.proprietarId
                  ? {
                      id: currentOwner.id,
                      eticheta: `${ownerName(currentOwner)} — ${formatPhone(currentOwner.telefon)}`,
                    }
                  : undefined
              }
              {...form.getInputProps('proprietarId')}
              value={form.values.proprietarId}
              onChange={(value) => form.setFieldValue('proprietarId', value)}
            />
            <TextInput label="Nume" required maxLength={60} {...form.getInputProps('nume')} />
            <SpecieSelect
              required
              selectedOption={animal ? { id: animal.specieId, eticheta: animal.specie } : undefined}
              {...form.getInputProps('specieId')}
              value={form.values.specieId}
              onChange={(value) => form.setFieldValue('specieId', value)}
            />
            <TextInput label="Rasă" maxLength={80} {...form.getInputProps('rasa')} />
            <div>
              <Text component="label" id="animal-sex-label" size="sm" fw={500}>
                Sex *
              </Text>
              <SegmentedControl
                fullWidth
                aria-labelledby="animal-sex-label"
                data={[
                  { value: 'M', label: 'Mascul' },
                  { value: 'F', label: 'Femelă' },
                ]}
                {...form.getInputProps('sex')}
              />
              {form.errors.sex && (
                <Text c="red" size="xs">
                  {form.errors.sex}
                </Text>
              )}
            </div>
            <DatePickerInput
              label="Data nașterii"
              clearable
              valueFormat="DD.MM.YYYY"
              maxDate={clinicNow().format('YYYY-MM-DD')}
              {...form.getInputProps('dataNasterii')}
            />
            {form.values.dataNasterii && !validateBirthDate(form.values.dataNasterii) && (
              <Text size="sm" c="dimmed">
                Vârstă: {formatAge(form.values.dataNasterii)}
              </Text>
            )}
            <TextInput label="Culoare" maxLength={60} {...form.getInputProps('culoare')} />
            <TextInput
              label="Microcip"
              inputMode="numeric"
              maxLength={15}
              description="Opțional, exact 15 cifre. Microcipul trebuie să fie unic."
              {...form.getInputProps('microcip')}
              onChange={(event) =>
                form.setFieldValue(
                  'microcip',
                  event.currentTarget.value.replace(/\D/g, '').slice(0, 15),
                )
              }
            />
            <Switch
              label="Sterilizat"
              {...form.getInputProps('sterilizat', { type: 'checkbox' })}
            />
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
