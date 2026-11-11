import { Button, Group, Modal, Stack } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useNavigate } from 'react-router';
import { useAuth } from '../../auth/useAuth';
import { AsyncEntitySelect, MedicSelect, useDirtyGuard } from '../../components';
import { applyFormErrors } from '../../utils/errors';
import { closeCatalogForm } from '../medici/catalog';
import { useConsultatieMutation } from './api';

export function emergencyBody(animalId: number, medicId: number | null, role: string) {
  return role === 'medic' ? { animalId } : { animalId, medicId };
}
export function UrgentaModal({ onClose }: { onClose: () => void }) {
  const { utilizator } = useAuth();
  const mutation = useConsultatieMutation();
  const navigate = useNavigate();
  const form = useForm({
    initialValues: { animalId: null as number | null, medicId: utilizator?.medicId ?? null },
    validate: {
      animalId: (value) => (value ? null : 'Animalul este obligatoriu.'),
      medicId: (value) =>
        utilizator?.rol === 'admin' && !value ? 'Medicul este obligatoriu.' : null,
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
        title="Consultație de urgență"
        centered
        closeOnEscape={!mutation.isPending}
        closeOnClickOutside={!mutation.isPending}
      >
        <form
          onSubmit={form.onSubmit(async (values) => {
            if (!values.animalId || !utilizator) return;
            try {
              const result = await mutation.mutateAsync({
                body: emergencyBody(values.animalId, values.medicId, utilizator.rol),
              });
              form.resetDirty();
              onClose();
              void navigate(`/consultatii/${result.id}`);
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
            />
            {utilizator?.rol === 'admin' && (
              <MedicSelect
                required
                value={form.values.medicId}
                onChange={(value) => form.setFieldValue('medicId', value)}
                error={form.errors.medicId}
              />
            )}
            <Group justify="end">
              <Button variant="default" onClick={close} disabled={mutation.isPending}>
                Anulează
              </Button>
              <Button type="submit" loading={mutation.isPending}>
                Începe consultația
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
      {guard}
    </>
  );
}
