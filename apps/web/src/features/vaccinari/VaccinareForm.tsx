import { Button, Group, Modal, Skeleton, Stack, TextInput, Textarea } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useQuery } from '@tanstack/react-query';
import type { AnimalDto, VaccinareDto } from '@vetcare/shared';
import { AsyncEntitySelect, ErrorState, MedicamentSelect, useDirtyGuard } from '../../components';
import { clinicNow } from '../../utils/dates';
import { applyFormErrors } from '../../utils/errors';
import { closeCatalogForm, optionalText } from '../medici/catalog';
import { consultatieQuery } from '../consultatii/api';
import { BR32_MESSAGE, validDate } from '../consultatii/common';
import { useVaccinareMutation } from './api';

export interface VaccinMetadata {
  dataRapel: string | null;
  serieLot: string;
  observatii: string;
}
export function validateRapel(value: string | null, administration: string) {
  return value && (!validDate(value) || value <= administration) ? BR32_MESSAGE : null;
}
export const metadataBody = (values: VaccinMetadata) => ({
  dataRapel: values.dataRapel,
  serieLot: optionalText(values.serieLot),
  observatii: optionalText(values.observatii),
});
export const metadataValidators = (administration: string) => ({
  dataRapel: (value: string | null) => validateRapel(value, administration),
  serieLot: (value: string) =>
    value.length <= 50 ? null : 'Seria lotului poate avea cel mult 50 de caractere.',
  observatii: (value: string) =>
    value.length <= 255 ? null : 'Observațiile pot avea cel mult 255 de caractere.',
});
export function validateAdministration(value: string | null) {
  return value && validDate(value) && value <= clinicNow().format('YYYY-MM-DD')
    ? null
    : 'Data administrării trebuie să fie cel mult azi.';
}
export function VaccinMetadataFields({
  values,
  onChange,
  errors,
  administration,
  disabled = false,
}: {
  values: VaccinMetadata;
  onChange: (patch: Partial<VaccinMetadata>) => void;
  errors: Partial<Record<keyof VaccinMetadata, React.ReactNode>>;
  administration: string;
  disabled?: boolean;
}) {
  return (
    <>
      <DatePickerInput
        label="Data rapelului"
        clearable
        valueFormat="DD.MM.YYYY"
        minDate={
          validDate(administration)
            ? clinicNow()
                .year(Number(administration.slice(0, 4)))
                .month(Number(administration.slice(5, 7)) - 1)
                .date(Number(administration.slice(8, 10)))
                .add(1, 'day')
                .format('YYYY-MM-DD')
            : undefined
        }
        value={values.dataRapel}
        onChange={(value) => onChange({ dataRapel: value })}
        error={errors.dataRapel}
        disabled={disabled}
      />
      <TextInput
        label="Serie lot"
        maxLength={50}
        value={values.serieLot}
        error={errors.serieLot}
        onChange={(event) => onChange({ serieLot: event.currentTarget.value })}
        disabled={disabled}
      />
      <Textarea
        label="Observații"
        placeholder="Clinica unde s-a administrat"
        maxLength={255}
        value={values.observatii}
        error={errors.observatii}
        onChange={(event) => onChange({ observatii: event.currentTarget.value })}
        disabled={disabled}
      />
    </>
  );
}
/** Also used by the future patient record; it does not depend on reports. */
export function VaccinareExternaFormModal({
  animal,
  onClose,
  onSaved,
}: {
  animal?: AnimalDto;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const mutation = useVaccinareMutation();
  const form = useForm({
    initialValues: {
      animalId: animal?.id ?? (null as number | null),
      medicamentId: null as number | null,
      dataAdministrarii: clinicNow().format('YYYY-MM-DD') as string | null,
      dataRapel: null as string | null,
      serieLot: '',
      observatii: '',
    },
    validate: {
      animalId: (value) => (value ? null : 'Animalul este obligatoriu.'),
      medicamentId: (value) => (value ? null : 'Vaccinul este obligatoriu.'),
      dataAdministrarii: validateAdministration,
      dataRapel: (value, values) => validateRapel(value, values.dataAdministrarii ?? ''),
      serieLot: metadataValidators('').serieLot,
      observatii: metadataValidators('').observatii,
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
        title="Adaugă vaccinare externă"
        centered
        closeOnEscape={!mutation.isPending}
        closeOnClickOutside={!mutation.isPending}
      >
        <form
          onSubmit={form.onSubmit(async (values) => {
            try {
              await mutation.mutateAsync({
                body: {
                  animalId: values.animalId,
                  medicamentId: values.medicamentId,
                  dataAdministrarii: values.dataAdministrarii,
                  ...metadataBody(values),
                },
              });
              notifications.show({ color: 'teal', message: 'Vaccinarea a fost salvată.' });
              onSaved?.();
              onClose();
            } catch (error) {
              applyFormErrors(form, error);
            }
          })}
        >
          <Stack>
            <AsyncEntitySelect
              resource="animale"
              label="Animal"
              required
              value={form.values.animalId}
              onChange={(value) => form.setFieldValue('animalId', value)}
              error={form.errors.animalId}
              selectedOption={
                animal
                  ? { id: animal.id, eticheta: `${animal.nume} (${animal.specie})` }
                  : undefined
              }
            />
            <MedicamentSelect
              label="Vaccin"
              required
              esteVaccin
              value={form.values.medicamentId}
              onChange={(value) => form.setFieldValue('medicamentId', value)}
              error={form.errors.medicamentId}
            />
            <DatePickerInput
              label="Data administrării"
              required
              maxDate={clinicNow().format('YYYY-MM-DD')}
              valueFormat="DD.MM.YYYY"
              {...form.getInputProps('dataAdministrarii')}
            />
            <VaccinMetadataFields
              values={form.values}
              errors={form.errors}
              onChange={form.setValues}
              administration={form.values.dataAdministrarii ?? ''}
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
export function VaccinareEditModal({
  vaccination,
  onClose,
}: {
  vaccination: VaccinareDto;
  onClose: () => void;
}) {
  const mutation = useVaccinareMutation();
  const consultation = useQuery({
    ...consultatieQuery(vaccination.consultatieId ?? 0),
    enabled: !vaccination.externa && vaccination.consultatieId !== null,
    staleTime: 0,
  });
  const allowed = vaccination.externa || consultation.data?.poateModifica === true;
  const form = useForm<VaccinMetadata>({
    initialValues: {
      dataRapel: vaccination.dataRapel,
      serieLot: vaccination.serieLot ?? '',
      observatii: vaccination.observatii ?? '',
    },
    validate: metadataValidators(vaccination.dataAdministrarii),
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
        title={`Editează vaccinarea — ${vaccination.vaccin}`}
        centered
        closeOnEscape={!mutation.isPending}
        closeOnClickOutside={!mutation.isPending}
      >
        {!vaccination.externa && consultation.isFetching ? (
          <Skeleton h={180} />
        ) : consultation.isError ? (
          <ErrorState error={consultation.error} onRetry={() => void consultation.refetch()} />
        ) : (
          <form
            onSubmit={form.onSubmit(async (values) => {
              if (!allowed) return;
              try {
                await mutation.mutateAsync({
                  method: 'patch',
                  id: vaccination.id,
                  body: metadataBody(values),
                });
                notifications.show({ color: 'teal', message: 'Vaccinarea a fost salvată.' });
                onClose();
              } catch (error) {
                applyFormErrors(form, error);
              }
            })}
          >
            <Stack>
              {!allowed && (
                <p>
                  {consultation.data?.inchisa
                    ? 'Consultația este închisă.'
                    : 'Consultația aparține altui medic.'}
                </p>
              )}
              <VaccinMetadataFields
                values={form.values}
                errors={form.errors}
                onChange={form.setValues}
                administration={vaccination.dataAdministrarii}
                disabled={!allowed}
              />
              <Group justify="end">
                <Button variant="default" disabled={mutation.isPending} onClick={close}>
                  Închide
                </Button>
                {allowed && (
                  <Button type="submit" loading={mutation.isPending} disabled={!form.isDirty()}>
                    Salvează
                  </Button>
                )}
              </Group>
            </Stack>
          </form>
        )}
      </Modal>
      {guard}
    </>
  );
}
