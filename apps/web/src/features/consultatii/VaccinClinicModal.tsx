import { Button, Group, Modal, Stack } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { MedicamentSelect, useDirtyGuard } from '../../components';
import { calendarDay, clinicDate } from '../../utils/dates';
import { applyFormErrors } from '../../utils/errors';
import { closeCatalogForm } from '../medici/catalog';
import { metadataBody, metadataValidators, VaccinMetadataFields } from '../vaccinari/VaccinareForm';
import { useConsultatieMutation } from './api';
import { BR34_MESSAGE } from './common';

export function VaccinClinicModal({
  consultatieId,
  dataOra,
  onClose,
}: {
  consultatieId: number;
  dataOra: string;
  onClose: () => void;
}) {
  const administration = clinicDate(dataOra).format('YYYY-MM-DD');
  const mutation = useConsultatieMutation(consultatieId);
  const form = useForm({
    initialValues: {
      medicamentId: null as number | null,
      dataRapel: calendarDay(administration).add(1, 'year').format('YYYY-MM-DD') as string | null,
      serieLot: '',
      observatii: '',
    },
    validate: {
      medicamentId: (value) => (value ? null : 'Vaccinul este obligatoriu.'),
      ...metadataValidators(administration),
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
        onClose={close}
        title="Adaugă vaccinare"
        centered
        closeOnEscape={!mutation.isPending}
        closeOnClickOutside={!mutation.isPending}
      >
        <form
          noValidate
          onSubmit={form.onSubmit(async (values) => {
            try {
              const result = await mutation.mutateAsync({
                path: '/vaccinari',
                body: { medicamentId: values.medicamentId, ...metadataBody(values) },
              });
              if (!result.servicii.some((item) => item.categorie === 'vaccinare')) {
                notifications.show({ color: 'orange', message: BR34_MESSAGE });
              }
              onClose();
            } catch (error) {
              applyFormErrors(form, error);
            }
          })}
        >
          <Stack>
            <MedicamentSelect
              label="Vaccin"
              required
              esteVaccin
              requireStock
              value={form.values.medicamentId}
              onChange={(value) => form.setFieldValue('medicamentId', value)}
              error={form.errors.medicamentId}
            />
            <Group gap="xs">
              {(
                [
                  ['+21 zile', 21, 'day'],
                  ['+1 lună', 1, 'month'],
                  ['+6 luni', 6, 'month'],
                  ['+1 an', 1, 'year'],
                ] as const
              ).map(([label, amount, unit]) => (
                <Button
                  key={label}
                  size="xs"
                  variant="light"
                  onClick={() =>
                    form.setFieldValue(
                      'dataRapel',
                      calendarDay(administration).add(amount, unit).format('YYYY-MM-DD'),
                    )
                  }
                >
                  {label}
                </Button>
              ))}
            </Group>
            <VaccinMetadataFields
              values={form.values}
              onChange={form.setValues}
              errors={form.errors}
              administration={administration}
            />
            <Group justify="end">
              <Button variant="default" disabled={mutation.isPending} onClick={close}>
                Anulează
              </Button>
              <Button type="submit" loading={mutation.isPending}>
                Adaugă
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
      {guard}
    </>
  );
}
