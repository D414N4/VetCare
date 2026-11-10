import { Button, Card, Center, Group, PasswordInput, Stack, TextInput, Title } from '@mantine/core';
import { IconPaw } from '@tabler/icons-react';

export function Component() {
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
          <TextInput label="Email" type="email" autoComplete="username" required />
          <PasswordInput
            label="Parolă"
            autoComplete="current-password"
            visibilityToggleButtonProps={{ 'aria-label': 'Arată sau ascunde parola' }}
            required
          />
          <Button fullWidth disabled>
            Intră în cont
          </Button>
        </Stack>
      </Card>
    </Center>
  );
}
