import { Button, Center, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconLock } from '@tabler/icons-react';
import { Link } from 'react-router';

export function Component() {
  return (
    <Center mih="60dvh">
      <Stack align="center">
        <ThemeIcon color="red" variant="light" size={64}>
          <IconLock size={36} />
        </ThemeIcon>
        <Title order={2}>Acces interzis</Title>
        <Text ta="center">Nu aveți acces la această pagină.</Text>
        <Button component={Link} to="/">
          Înapoi la tabloul de bord
        </Button>
      </Stack>
    </Center>
  );
}
