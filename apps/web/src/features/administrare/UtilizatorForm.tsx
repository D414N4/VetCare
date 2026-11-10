import {
  Button,
  Group,
  PasswordInput,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { ROL_LABELS, type Rol, type UtilizatorDto } from '@vetcare/shared';
import { useSaveUtilizator } from '../../api/utilizatori';
import { useAuth } from '../../auth/useAuth';
import { FormDrawer } from '../../components/FormDrawer';
import { MedicSelect } from '../../components/EntitySelects';
import { PasswordStrength, passwordVisibility } from '../../components/PasswordFields';
import { confirmAction } from '../../components/ConfirmAction';
import {
  isOwnAccount,
  validateConfirmation,
  validateEmail,
  validateMedicAccount,
  validateName,
  validatePassword,
} from '../../utils/validation';
import { applyFormErrors } from '../../utils/errors';
import { formatMedic } from '../../utils/format';

export function UtilizatorForm({
  user,
  onClose,
}: {
  user: UtilizatorDto | null;
  onClose: () => void;
}) {
  const { utilizator, updateUser } = useAuth();
  const own = user !== null && isOwnAccount(user.id, utilizator?.id);
  const form = useForm({
    initialValues: {
      numeComplet: user?.numeComplet ?? '',
      email: user?.email ?? '',
      rol: user?.rol ?? ('receptie' as Rol),
      medicId: user?.medicId ?? (null as number | null),
      parola: '',
      confirmare: '',
    },
    validate: {
      numeComplet: validateName,
      email: validateEmail,
      medicId: (value, values) => validateMedicAccount(value, values.rol),
      parola: (value) => (user ? null : validatePassword(value)),
      confirmare: (value, values) => (user ? null : validateConfirmation(value, values.parola)),
    },
  });
  const mutation = useSaveUtilizator();
  return (
    <FormDrawer
      opened
      title={user ? 'Editează utilizator' : 'Adaugă utilizator'}
      onClose={onClose}
      dirty={form.isDirty()}
      loading={mutation.isPending}
    >
      <form
        noValidate
        onSubmit={form.onSubmit(async (values) => {
          const body = {
            numeComplet: values.numeComplet.trim(),
            email: values.email.trim().toLowerCase(),
            rol: values.rol,
            ...(values.rol === 'medic' && values.medicId !== null
              ? { medicId: values.medicId }
              : {}),
          };
          try {
            const saved = await mutation.mutateAsync(
              user
                ? {
                    id: user.id,
                    body: { ...body, ...(values.rol !== 'medic' ? { medicId: null } : {}) },
                  }
                : { body: { ...body, parola: values.parola } },
            );
            if (own) updateUser(saved);
            form.resetDirty();
            notifications.show({ color: 'teal', message: 'Utilizatorul a fost salvat.' });
            onClose();
          } catch (error) {
            applyFormErrors(form, error);
          }
        })}
      >
        <Stack>
          <TextInput
            label="Nume complet"
            required
            maxLength={120}
            autoComplete="name"
            disabled={mutation.isPending}
            {...form.getInputProps('numeComplet')}
          />
          <TextInput
            label="Email"
            type="email"
            required
            autoComplete="email"
            disabled={mutation.isPending}
            {...form.getInputProps('email')}
          />
          <Stack gap={4}>
            <Text size="sm" fw={500}>
              Rol{' '}
              <Text component="span" c="red">
                *
              </Text>
            </Text>
            <Tooltip
              label="Nu vă puteți schimba rolul propriului cont."
              disabled={!own}
              multiline
              maw={260}
            >
              <div>
                <SegmentedControl
                  fullWidth
                  aria-label="Rol"
                  value={form.values.rol}
                  disabled={own || mutation.isPending}
                  data={Object.entries(ROL_LABELS).map(([value, label]) => ({ value, label }))}
                  onChange={(value) => {
                    if (value === 'admin' || value === 'receptie' || value === 'medic') {
                      form.setFieldValue('rol', value);
                      form.setFieldValue('medicId', null);
                    }
                  }}
                />
              </div>
            </Tooltip>
          </Stack>
          {form.values.rol === 'medic' && (
            <MedicSelect
              required
              faraCont
              value={form.values.medicId}
              onChange={(value) => form.setFieldValue('medicId', value)}
              error={form.errors.medicId}
              disabled={mutation.isPending}
              selectedOption={
                user?.medic ? { id: user.medic.id, eticheta: formatMedic(user.medic) } : null
              }
            />
          )}
          {!user && (
            <>
              <PasswordInput
                label="Parolă"
                required
                autoComplete="new-password"
                disabled={mutation.isPending}
                visibilityToggleButtonProps={passwordVisibility}
                {...form.getInputProps('parola')}
              />
              <PasswordStrength value={form.values.parola} />
              <PasswordInput
                label="Confirmă parola"
                required
                autoComplete="new-password"
                disabled={mutation.isPending}
                visibilityToggleButtonProps={passwordVisibility}
                {...form.getInputProps('confirmare')}
              />
            </>
          )}
          <Group justify="end" mt="md">
            <Button
              variant="default"
              disabled={mutation.isPending}
              onClick={() => {
                if (form.isDirty()) {
                  confirmAction({
                    title: 'Modificări nesalvate',
                    message: 'Aveți modificări nesalvate. Închideți fără să salvați?',
                    confirmLabel: 'Închide fără salvare',
                    onConfirm: onClose,
                  });
                } else onClose();
              }}
            >
              Anulează
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              Salvează
            </Button>
          </Group>
        </Stack>
      </form>
    </FormDrawer>
  );
}
