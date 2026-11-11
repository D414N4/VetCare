import {
  Alert,
  Autocomplete,
  Button,
  Group,
  Modal,
  NumberInput,
  Stack,
  Switch,
  Text,
  Textarea,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useQuery } from '@tanstack/react-query';
import type { PrescriptieDto } from '@vetcare/shared';
import { api } from '../../api/client';
import { queryKeys } from '../../api/query-keys';
import {
  ErrorState,
  MedicamentSelect,
  useDirtyGuard,
  type MedicamentOption,
} from '../../components';
import { applyFormErrors } from '../../utils/errors';
import { formatQuantity } from '../../utils/format';
import { closeCatalogForm, optionalText, quantityInputProps } from '../medici/catalog';
import { useConsultatieMutation } from './api';
import { validScale } from './common';

export interface PrescriptieValues {
  medicamentId: number | null;
  cantitate: number | string;
  doza: string;
  durataZile: number | string;
  instructiuni: string;
  eliberat: boolean;
}
export function prescriptionErrors(
  values: PrescriptieValues,
  medication?: MedicamentOption,
  edit = false,
) {
  const errors: Record<string, string> = {};
  if (!edit) {
    if (!values.medicamentId) errors.medicamentId = 'Medicamentul este obligatoriu.';
    else if (!medication) errors.medicamentId = 'Selectați un medicament disponibil.';
    else if (medication.esteVaccin)
      errors.medicamentId = 'Vaccinurile se înregistrează în secțiunea Vaccinări.';
    const quantity = Number(values.cantitate);
    if (!validScale(quantity, 2) || quantity <= 0 || quantity > 1000)
      errors.cantitate =
        'Cantitatea trebuie să fie mai mare decât 0 și cel mult 1000 (maximum 2 zecimale).';
    else if (values.eliberat && medication && quantity > medication.stocCurent) {
      errors.cantitate = `Stoc insuficient pentru ${medication.eticheta}: disponibil ${medication.stocCurent} ${medication.unitateMasura}.`;
    }
  }
  if (values.doza.trim().length < 2 || values.doza.trim().length > 100)
    errors.doza = 'Doza trebuie să aibă între 2 și 100 de caractere.';
  if (
    values.durataZile !== '' &&
    (!Number.isInteger(Number(values.durataZile)) ||
      Number(values.durataZile) < 1 ||
      Number(values.durataZile) > 365)
  )
    errors.durataZile = 'Durata trebuie să fie între 1 și 365 de zile.';
  if (values.instructiuni.length > 1000)
    errors.instructiuni = 'Instrucțiunile pot avea cel mult 1000 de caractere.';
  return errors;
}
export function prescriptionBody(values: PrescriptieValues, edit = false) {
  const metadata = {
    doza: values.doza.trim(),
    durataZile: values.durataZile === '' ? null : Number(values.durataZile),
    instructiuni: optionalText(values.instructiuni),
  };
  return edit
    ? metadata
    : {
        medicamentId: values.medicamentId,
        cantitate: Number(values.cantitate),
        eliberat: values.eliberat,
        ...metadata,
      };
}
export function PrescriptieModal({
  consultatieId,
  prescription,
  onClose,
}: {
  consultatieId: number;
  prescription?: PrescriptieDto;
  onClose: () => void;
}) {
  const options = useQuery({
    queryKey: queryKeys.options('medicamente', { esteVaccin: false }),
    queryFn: async () =>
      (await api.get<MedicamentOption[]>('/medicamente/optiuni', { params: { esteVaccin: false } }))
        .data,
    enabled: !prescription,
  });
  const mutation = useConsultatieMutation(consultatieId);
  const form = useForm<PrescriptieValues>({
    initialValues: {
      medicamentId: prescription?.medicamentId ?? null,
      cantitate: prescription?.cantitate ?? 1,
      doza: prescription?.doza ?? '',
      durataZile: prescription?.durataZile ?? '',
      instructiuni: prescription?.instructiuni ?? '',
      eliberat: prescription?.eliberat ?? true,
    },
    validate: (values) =>
      prescriptionErrors(
        values,
        options.data?.find((item) => item.id === values.medicamentId),
        !!prescription,
      ),
  });
  const medication = options.data?.find((item) => item.id === form.values.medicamentId);
  const guard = useDirtyGuard(form.isDirty());
  const close = () => {
    if (!mutation.isPending) closeCatalogForm(form.isDirty(), onClose);
  };
  return (
    <>
      <Modal
        opened
        onClose={close}
        title={prescription ? 'Editează prescripția' : 'Adaugă prescripție'}
        centered
        closeOnEscape={!mutation.isPending}
        closeOnClickOutside={!mutation.isPending}
      >
        <form
          onSubmit={form.onSubmit(async (values) => {
            try {
              await mutation.mutateAsync({
                method: prescription ? 'patch' : 'post',
                path: `/prescriptii${prescription ? `/${prescription.id}` : ''}`,
                body: prescriptionBody(values, !!prescription),
              });
              onClose();
            } catch (error) {
              applyFormErrors(form, error);
            }
          })}
        >
          <Stack>
            {prescription ? (
              <Alert color="blue">
                {prescription.denumire} —{' '}
                {formatQuantity(prescription.cantitate, prescription.unitateMasura)} ·{' '}
                {prescription.eliberat ? 'Din clinică' : 'Rețetă'}. Cantitatea și eliberarea nu se
                modifică. Ștergeți și adăugați din nou pentru a le schimba.
              </Alert>
            ) : (
              <>
                <MedicamentSelect
                  required
                  esteVaccin={false}
                  requireStock={form.values.eliberat}
                  value={form.values.medicamentId}
                  onChange={(value) => form.setFieldValue('medicamentId', value)}
                  error={form.errors.medicamentId}
                />
                {options.isError && (
                  <ErrorState error={options.error} onRetry={() => void options.refetch()} />
                )}
                {medication && (
                  <Text size="sm">
                    Stoc disponibil:{' '}
                    {formatQuantity(medication.stocCurent, medication.unitateMasura)}
                  </Text>
                )}
                <Switch
                  label="Eliberat din clinică"
                  {...form.getInputProps('eliberat', { type: 'checkbox' })}
                />
                <NumberInput
                  label="Cantitate"
                  required
                  min={0.01}
                  max={
                    form.values.eliberat && medication
                      ? Math.min(1000, medication.stocCurent)
                      : 1000
                  }
                  decimalScale={2}
                  decimalSeparator=","
                  allowNegative={false}
                  {...quantityInputProps(medication?.unitateMasura ?? '')}
                  {...form.getInputProps('cantitate')}
                />
              </>
            )}
            <Autocomplete
              label="Doză"
              required
              maxLength={100}
              data={['1 cp la 12 ore', '1 cp pe zi', '0,1 ml/kg pe zi']}
              {...form.getInputProps('doza')}
            />
            <NumberInput
              label="Durată (zile)"
              min={1}
              max={365}
              allowDecimal={false}
              {...form.getInputProps('durataZile')}
            />
            <Textarea
              label="Instrucțiuni"
              maxLength={1000}
              autosize
              minRows={3}
              {...form.getInputProps('instructiuni')}
            />
            <Group justify="end">
              <Button variant="default" disabled={mutation.isPending} onClick={close}>
                Anulează
              </Button>
              <Button
                type="submit"
                loading={mutation.isPending}
                disabled={!prescription && (options.isPending || options.isError)}
              >
                {prescription ? 'Salvează' : 'Adaugă'}
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
      {guard}
    </>
  );
}
