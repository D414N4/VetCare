import {
  Alert,
  Button,
  Fieldset,
  Group,
  Modal,
  NumberInput,
  Stack,
  Text,
  Textarea,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import type { MedicamentDto } from '@vetcare/shared';
import { useStockMutation } from '../../api/medicamente';
import { useDirtyGuard } from '../../components';
import { applyFormErrors } from '../../utils/errors';
import { formatQuantity } from '../../utils/format';
import {
  closeCatalogForm,
  decimalInputProps,
  quantityInputProps,
  toDecimal,
  validDecimal,
  validateLength,
} from '../medici/catalog';
import { STOCK_MESSAGE } from './MedicamentForm';

export function validateStockEntry(value: number | string, current: number) {
  if (!validDecimal(value, 100_000, 0.01)) {
    return 'Cantitatea trebuie să fie mai mare decât 0 și cel mult 100000, cu cel mult două zecimale.';
  }
  return Math.round(toDecimal(value) * 100) + Math.round(current * 100) <= 9_999_999_999
    ? null
    : 'Stocul rezultat nu poate depăși 99999999,99.';
}
export const validateStockAdjustment = (value: number | string) =>
  validDecimal(value) ? null : STOCK_MESSAGE;
export const validateStockReason = (value: string) =>
  validateLength(value, 5, 255, 'Motivul trebuie să aibă între 5 și 255 de caractere.');
export const stockAfterEntry = (current: number, entry: number | string) =>
  (Math.round(current * 100) + Math.round(toDecimal(entry) * 100)) / 100;
export type StockModalMedicament = Pick<
  MedicamentDto,
  'id' | 'denumire' | 'stocCurent' | 'unitateMasura'
>;
export function StockModal({
  medicament,
  mode,
  onClose,
}: {
  medicament: StockModalMedicament;
  mode: 'intrare' | 'ajustare';
  onClose: () => void;
}) {
  const mutation = useStockMutation();
  const adjustment = mode === 'ajustare';
  const form = useForm<{ cantitate: number | string; stocNou: number | string; motiv: string }>({
    initialValues: { cantitate: '', stocNou: medicament.stocCurent, motiv: '' },
    validate: {
      cantitate: (value) => (adjustment ? null : validateStockEntry(value, medicament.stocCurent)),
      stocNou: (value) => (adjustment ? validateStockAdjustment(value) : null),
      motiv: (value) => (adjustment ? validateStockReason(value) : null),
    },
  });
  const guard = useDirtyGuard(form.isDirty());
  const close = () => {
    if (!mutation.isPending) closeCatalogForm(form.isDirty(), onClose);
  };
  return (
    <>
      <Modal
        opened
        title={adjustment ? 'Ajustare stoc' : 'Intrare în stoc'}
        onClose={close}
        closeOnEscape={!mutation.isPending}
        closeOnClickOutside={!mutation.isPending}
        withCloseButton={!mutation.isPending}
      >
        <form
          noValidate
          onSubmit={form.onSubmit(async (values) => {
            try {
              await mutation.mutateAsync(
                adjustment
                  ? {
                      id: medicament.id,
                      stocNou: toDecimal(values.stocNou),
                      motiv: values.motiv.trim(),
                    }
                  : { id: medicament.id, cantitate: toDecimal(values.cantitate) },
              );
              notifications.show({ color: 'teal', message: 'Stocul a fost actualizat.' });
              onClose();
            } catch (error) {
              applyFormErrors(form, error);
            }
          })}
        >
          <Fieldset disabled={mutation.isPending} variant="unstyled">
            <Stack>
              <Text fw={600}>{medicament.denumire}</Text>
              <Text>
                Stoc curent: {formatQuantity(medicament.stocCurent, medicament.unitateMasura)}
              </Text>
              {adjustment ? (
                <>
                  <Alert color="orange">Ajustarea înlocuiește stocul curent.</Alert>
                  <NumberInput
                    label="Stoc nou"
                    required
                    {...decimalInputProps}
                    {...quantityInputProps(medicament.unitateMasura)}
                    {...form.getInputProps('stocNou')}
                  />
                  <Textarea
                    label="Motiv"
                    required
                    minLength={5}
                    maxLength={255}
                    placeholder="Inventar lunar, Produs expirat…"
                    {...form.getInputProps('motiv')}
                  />
                </>
              ) : (
                <>
                  <NumberInput
                    label="Cantitate"
                    required
                    {...decimalInputProps}
                    min={0.01}
                    max={100_000}
                    {...quantityInputProps(medicament.unitateMasura)}
                    {...form.getInputProps('cantitate')}
                  />
                  <Text aria-live="polite">
                    Stoc după intrare:{' '}
                    {validateStockEntry(form.values.cantitate, medicament.stocCurent) === null
                      ? formatQuantity(
                          stockAfterEntry(medicament.stocCurent, form.values.cantitate),
                          medicament.unitateMasura,
                        )
                      : '—'}
                  </Text>
                </>
              )}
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
