import {
  Button,
  Fieldset,
  Group,
  NumberInput,
  Select,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import {
  CATEGORIE_SERVICIU_LABELS,
  MESAJ_PRET,
  type CategorieServiciu,
  type ServiciuDto,
} from '@vetcare/shared';
import { useSaveServiciu, type CreateServiciuBody } from '../../api/servicii';
import { FormDrawer } from '../../components';
import { applyFormErrors } from '../../utils/errors';
import {
  closeCatalogForm,
  decimalInputProps,
  toDecimal,
  validDecimal,
  validateLength,
} from '../medici/catalog';

export const categorieOptions = Object.entries(CATEGORIE_SERVICIU_LABELS).map(([value, label]) => ({
  value,
  label,
}));
export function isCategorie(value: string | null): value is CategorieServiciu {
  return categorieOptions.some((option) => option.value === value);
}
export interface ServiciuFormValues {
  denumire: string;
  categorie: string;
  pret: number | string;
  durataMin: number | string;
}
export const serviciuValidators = {
  denumire: (value: string) =>
    validateLength(value, 3, 120, 'Denumirea trebuie să aibă între 3 și 120 de caractere.'),
  categorie: (value: string) => (isCategorie(value) ? null : 'Categoria selectată nu este validă.'),
  pret: (value: number | string) => (validDecimal(value) ? null : MESAJ_PRET),
  durataMin: (value: number | string) => {
    const number = toDecimal(value);
    return Number.isInteger(number) && number >= 15 && number <= 480 && number % 15 === 0
      ? null
      : 'Durata trebuie să fie între 15 și 480 de minute, multiplu de 15.';
  },
};
export function toServiciuBody(values: ServiciuFormValues): CreateServiciuBody {
  if (!isCategorie(values.categorie)) throw new Error('Categoria selectată nu este validă.');
  return {
    denumire: values.denumire.trim(),
    categorie: values.categorie,
    pret: toDecimal(values.pret),
    durataMin: toDecimal(values.durataMin),
  };
}
export function ServiciuForm({
  serviciu,
  onClose,
}: {
  serviciu: ServiciuDto | null;
  onClose: () => void;
}) {
  const mutation = useSaveServiciu();
  const form = useForm<ServiciuFormValues>({
    initialValues: {
      denumire: serviciu?.denumire ?? '',
      categorie: serviciu?.categorie ?? '',
      pret: serviciu?.pret ?? 0,
      durataMin: serviciu?.durataMin ?? 30,
    },
    validate: serviciuValidators,
  });
  return (
    <FormDrawer
      opened
      title={serviciu ? 'Editează serviciu' : 'Adaugă serviciu'}
      dirty={form.isDirty()}
      loading={mutation.isPending}
      onClose={onClose}
    >
      <form
        noValidate
        onSubmit={form.onSubmit(async (values) => {
          try {
            const body = toServiciuBody(values);
            await mutation.mutateAsync(serviciu ? { id: serviciu.id, body } : { body });
            notifications.show({ color: 'teal', message: 'Serviciul a fost salvat.' });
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
            <Select
              label="Categorie"
              required
              data={categorieOptions}
              {...form.getInputProps('categorie')}
            />
            <NumberInput
              label="Preț"
              required
              {...decimalInputProps}
              suffix=" lei"
              {...form.getInputProps('pret')}
            />
            <NumberInput
              label="Durată estimată"
              min={15}
              max={480}
              step={15}
              allowDecimal={false}
              suffix=" min"
              {...form.getInputProps('durataMin')}
            />
            <Text size="sm" c="dimmed">
              Modificarea prețului nu afectează consultațiile și facturile existente.
            </Text>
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
