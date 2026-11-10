import { Button, Card, Group, PasswordInput, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMutation } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { ROL_LABELS } from '@vetcare/shared';
import { useAuth } from '../../auth/useAuth';
import { changePassword } from '../../api/auth';
import { PageHeader } from '../../components/PageHeader';
import { useDirtyGuard } from '../../components/FormDrawer';
import { PasswordStrength, passwordVisibility } from '../../components/PasswordFields';
import { confirmAction } from '../../components/ConfirmAction';
import { applyFormErrors } from '../../utils/errors';
import { validateConfirmation, validatePassword } from '../../utils/validation';
import { formatMedic } from '../../utils/format';

export function Component() {
  const { utilizator } = useAuth();
  const form = useForm({
    initialValues: { parolaCurenta: '', parolaNoua: '', confirmare: '' },
    validate: {
      parolaCurenta: (value) => (value ? null : 'Parola curentă este obligatorie.'),
      parolaNoua: (value, values) =>
        validatePassword(value) ??
        (value === values.parolaCurenta
          ? 'Parola nouă trebuie să fie diferită de cea curentă.'
          : null),
      confirmare: (value, values) => validateConfirmation(value, values.parolaNoua),
    },
  });
  const mutation = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      form.reset();
      notifications.show({ color: 'teal', message: 'Parola a fost schimbată.' });
    },
    onError: (error) => applyFormErrors(form, error),
  });
  const guard = useDirtyGuard(form.isDirty());
  if (!utilizator) return null;
  return (
    <>
      <PageHeader title="Profil" />
      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <Card>
          <Stack>
            <Title order={3}>Datele contului</Title>
            {[
              ['Nume complet', utilizator.numeComplet],
              ['Email', utilizator.email],
              ['Rol', ROL_LABELS[utilizator.rol]],
              ['Medic asociat', utilizator.medic ? formatMedic(utilizator.medic) : '—'],
            ].map(([label, value]) => (
              <div key={label}>
                <Text size="sm" c="dimmed">
                  {label}
                </Text>
                <Text style={{ overflowWrap: 'anywhere' }}>{value}</Text>
              </div>
            ))}
          </Stack>
        </Card>
        <Card>
          <form
            noValidate
            onSubmit={form.onSubmit(({ parolaCurenta, parolaNoua }) =>
              mutation.mutate({ parolaCurenta, parolaNoua }),
            )}
          >
            <Stack>
              <Title order={3}>Schimbă parola</Title>
              <PasswordInput
                label="Parolă curentă"
                autoComplete="current-password"
                required
                disabled={mutation.isPending}
                visibilityToggleButtonProps={passwordVisibility}
                {...form.getInputProps('parolaCurenta')}
              />
              <PasswordInput
                label="Parolă nouă"
                autoComplete="new-password"
                required
                disabled={mutation.isPending}
                visibilityToggleButtonProps={passwordVisibility}
                {...form.getInputProps('parolaNoua')}
              />
              <PasswordStrength value={form.values.parolaNoua} />
              <PasswordInput
                label="Confirmă parola"
                autoComplete="new-password"
                required
                disabled={mutation.isPending}
                visibilityToggleButtonProps={passwordVisibility}
                {...form.getInputProps('confirmare')}
              />
              <Group justify="end">
                <Button
                  variant="default"
                  disabled={mutation.isPending || !form.isDirty()}
                  onClick={() => {
                    if (form.isDirty()) {
                      confirmAction({
                        title: 'Modificări nesalvate',
                        message: 'Aveți modificări nesalvate. Închideți fără să salvați?',
                        confirmLabel: 'Renunță la modificări',
                        onConfirm: () => form.reset(),
                      });
                    }
                  }}
                >
                  Anulează
                </Button>
                <Button type="submit" loading={mutation.isPending} disabled={!form.isDirty()}>
                  Schimbă parola
                </Button>
              </Group>
            </Stack>
          </form>
        </Card>
      </SimpleGrid>
      {guard}
    </>
  );
}
