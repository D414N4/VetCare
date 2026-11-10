import {
  Alert,
  Button,
  Card,
  Center,
  Group,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IconPaw } from '@tabler/icons-react';
import { useForm } from '@mantine/form';
import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../../auth/useAuth';
import { safeRedirect } from '../../auth/session';
import { applyFormErrors, getErrorMessage } from '../../utils/errors';
import { validateEmail, validatePassword } from '../../utils/validation';
import { passwordVisibility } from '../../components/PasswordFields';

const demoAccounts = [
  { email: 'admin@vetcare.ro', parola: 'Admin123!', label: 'Administrator' },
  { email: 'receptie@vetcare.ro', parola: 'Receptie123!', label: 'Recepție' },
  { email: 'ana.popescu@vetcare.ro', parola: 'Medic123!', label: 'Medic' },
];

export function Component() {
  const { login, isAuthenticated } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const redirect = safeRedirect(params.get('redirect'));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const form = useForm({
    initialValues: { email: '', parola: '' },
    validate: { email: validateEmail, parola: validatePassword },
  });
  if (isAuthenticated) return <Navigate to={redirect} replace />;
  return (
    <Center mih="100dvh" p="md">
      <Card w="100%" maw={420}>
        <Stack>
          <Group justify="center">
            <IconPaw size={34} color="var(--mantine-color-teal-6)" />
            <Title order={1} size="h2">
              VetCare
            </Title>
          </Group>
          <Title order={2} size="h3" ta="center">
            Autentificare în VetCare
          </Title>
          <form
            noValidate
            onSubmit={form.onSubmit(async ({ email, parola }) => {
              setLoading(true);
              setError('');
              try {
                await login(email, parola);
                navigate(redirect, { replace: true });
              } catch (failure) {
                applyFormErrors(form, failure);
                setError(getErrorMessage(failure));
              } finally {
                setLoading(false);
              }
            })}
          >
            <Stack>
              <TextInput
                label="Email"
                type="email"
                autoComplete="username"
                required
                disabled={loading}
                {...form.getInputProps('email')}
              />
              <PasswordInput
                label="Parolă"
                autoComplete="current-password"
                visibilityToggleButtonProps={passwordVisibility}
                required
                disabled={loading}
                {...form.getInputProps('parola')}
              />
              {error && (
                <Alert color="red" role="alert">
                  {error}
                </Alert>
              )}
              <Button fullWidth type="submit" loading={loading}>
                Intră în cont
              </Button>
            </Stack>
          </form>
          {import.meta.env.DEV && (
            <Card withBorder p="sm">
              <Stack gap="xs">
                <Text size="sm" fw={600}>
                  Conturi demonstrative
                </Text>
                {demoAccounts.map((account) => (
                  <Stack key={account.email} gap={4}>
                    <Text size="xs">
                      {account.email} · {account.parola}
                    </Text>
                    <Button
                      size="xs"
                      variant="light"
                      disabled={loading}
                      onClick={() =>
                        form.setValues({ email: account.email, parola: account.parola })
                      }
                    >
                      Completează: {account.label}
                    </Button>
                  </Stack>
                ))}
              </Stack>
            </Card>
          )}
        </Stack>
      </Card>
    </Center>
  );
}
