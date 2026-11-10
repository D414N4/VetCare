import {
  Autocomplete,
  Button,
  Fieldset,
  Group,
  NumberInput,
  Stack,
  Switch,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { MESAJ_PRET, type MedicamentDto } from '@vetcare/shared';
import {
  useSaveMedicament,
  type CreateMedicamentBody,
  type UpdateMedicamentBody,
} from '../../api/medicamente';
import { FormDrawer } from '../../components';
import { applyFormErrors } from '../../utils/errors';
import {
  closeCatalogForm,
  decimalInputProps,
  optionalText,
  quantityInputProps,
  toDecimal,
  validDecimal,
  validateLength,
} from '../medici/catalog';

export const formaSuggestions = [
  'comprimate',
  'capsule',
  'suspensie',
  'soluție injectabilă',
  'picături',
  'unguent',
  'pipetă spot-on',
  'doză vaccin',
];
export const unitateSuggestions = ['buc', 'ml', 'g', 'doză', 'flacon', 'pipetă'];
export const STOCK_MESSAGE =
  'Stocul trebuie să fie între 0 și 99999999,99, cu cel mult două zecimale.';
export interface MedicamentFormValues {
  denumire: string;
  forma: string;
  unitateMasura: string;
  pretUnitar: number | string;
  stocMinim: number | string;
  stocCurent: number | string;
  esteVaccin: boolean;
}
export const medicamentValidators = {
  denumire: (value: string) =>
    validateLength(value, 3, 120, 'Denumirea trebuie să aibă între 3 și 120 de caractere.'),
  forma: (value: string) =>
    value.trim().length <= 40 ? null : 'Forma poate avea cel mult 40 de caractere.',
  unitateMasura: (value: string) =>
    validateLength(value, 1, 20, 'Unitatea de măsură trebuie să aibă între 1 și 20 de caractere.'),
  pretUnitar: (value: number | string) => (validDecimal(value) ? null : MESAJ_PRET),
  stocMinim: (value: number | string) => (validDecimal(value) ? null : STOCK_MESSAGE),
  stocCurent: (value: number | string) => (validDecimal(value) ? null : STOCK_MESSAGE),
};
export const toMedicamentUpdate = (values: MedicamentFormValues): UpdateMedicamentBody => ({
  denumire: values.denumire.trim(),
  forma: optionalText(values.forma),
  unitateMasura: values.unitateMasura.trim(),
  pretUnitar: toDecimal(values.pretUnitar),
  stocMinim: toDecimal(values.stocMinim),
  esteVaccin: values.esteVaccin,
});
export const toMedicamentCreate = (values: MedicamentFormValues): CreateMedicamentBody => ({
  denumire: values.denumire.trim(),
  forma: optionalText(values.forma),
  unitateMasura: values.unitateMasura.trim(),
  pretUnitar: toDecimal(values.pretUnitar),
  stocMinim: toDecimal(values.stocMinim),
  esteVaccin: values.esteVaccin,
  stocCurent: toDecimal(values.stocCurent),
});
export function MedicamentForm({
  medicament,
  onClose,
}: {
  medicament: MedicamentDto | null;
  onClose: () => void;
}) {
  const mutation = useSaveMedicament();
  const form = useForm<MedicamentFormValues>({
    initialValues: {
      denumire: medicament?.denumire ?? '',
      forma: medicament?.forma ?? '',
      unitateMasura: medicament?.unitateMasura ?? 'buc',
      pretUnitar: medicament?.pretUnitar ?? 0,
      stocMinim: medicament?.stocMinim ?? 0,
      stocCurent: 0,
      esteVaccin: medicament?.esteVaccin ?? false,
    },
    validate: {
      ...medicamentValidators,
      stocCurent: medicament ? () => null : medicamentValidators.stocCurent,
    },
  });
  return (
    <FormDrawer
      opened
      title={medicament ? 'Editează medicament' : 'Adaugă medicament'}
      dirty={form.isDirty()}
      loading={mutation.isPending}
      onClose={onClose}
    >
      <form
        noValidate
        onSubmit={form.onSubmit(async (values) => {
          try {
            await mutation.mutateAsync(
              medicament
                ? { id: medicament.id, body: toMedicamentUpdate(values) }
                : { body: toMedicamentCreate(values) },
            );
            notifications.show({ color: 'teal', message: 'Medicamentul a fost salvat.' });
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
              maxLength={120}
              {...form.getInputProps('denumire')}
            />
            <Switch
              label="Este vaccin"
              {...form.getInputProps('esteVaccin', { type: 'checkbox' })}
            />
            <Autocomplete
              label="Formă"
              data={formaSuggestions}
              maxLength={40}
              {...form.getInputProps('forma')}
            />
            <Autocomplete
              label="Unitate de măsură"
              required
              data={unitateSuggestions}
              maxLength={20}
              {...form.getInputProps('unitateMasura')}
            />
            <NumberInput
              label="Preț unitar"
              required
              {...decimalInputProps}
              suffix=" lei"
              {...form.getInputProps('pretUnitar')}
            />
            <NumberInput
              label="Stoc minim"
              {...decimalInputProps}
              {...quantityInputProps(form.values.unitateMasura)}
              {...form.getInputProps('stocMinim')}
            />
            {!medicament && (
              <NumberInput
                label="Stoc inițial"
                {...decimalInputProps}
                {...quantityInputProps(form.values.unitateMasura)}
                {...form.getInputProps('stocCurent')}
              />
            )}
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
