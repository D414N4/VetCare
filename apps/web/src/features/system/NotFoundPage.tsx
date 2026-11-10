import { Button, Center, Stack, Title } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { Link } from 'react-router';

export function Component() {
  return (
    <Center mih="60dvh">
      <Stack align="center">
        <IconSearch size={48} />
        <Title order={2} ta="center">
          Pagina nu a fost găsită.
        </Title>
        <Button component={Link} to="/">
          Înapoi la tabloul de bord
        </Button>
      </Stack>
    </Center>
  );
}
