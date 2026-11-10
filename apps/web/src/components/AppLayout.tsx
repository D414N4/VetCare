import {
  ActionIcon,
  AppShell,
  Burger,
  Container,
  Group,
  Menu,
  NavLink,
  ScrollArea,
  Stack,
  Text,
  Title,
  Tooltip,
  UnstyledButton,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconChevronDown,
  IconLogout,
  IconMoon,
  IconPaw,
  IconSun,
  IconUser,
} from '@tabler/icons-react';
import { Link, Outlet, useLocation } from 'react-router';
import { ROL_LABELS } from '@vetcare/shared';
import { useAuth } from '../auth/useAuth';
import { navigation } from './navigation';
import { BEFORE_LOGOUT_EVENT } from '../auth/session';
import { confirmAction } from './ConfirmAction';

export function AppLayout() {
  const [opened, { toggle, close }] = useDisclosure();
  const { utilizator, logout, hasRole } = useAuth();
  const location = useLocation();
  const scheme = useComputedColorScheme('light');
  const { setColorScheme } = useMantineColorScheme();
  const groups = [...new Set(navigation.map((item) => item.group))];
  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: 260, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding={{ base: 'sm', sm: 'lg' }}
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="xs" wrap="nowrap">
            <Burger
              opened={opened}
              onClick={toggle}
              hiddenFrom="sm"
              size="sm"
              aria-label="Deschide sau închide meniul"
            />
            <Link to="/" style={{ textDecoration: 'none', color: 'var(--mantine-color-teal-6)' }}>
              <Group gap={6} wrap="nowrap">
                <IconPaw size={28} />
                <Title order={1} size="h3">
                  VetCare
                </Title>
              </Group>
            </Link>
          </Group>
          <Group gap="xs" wrap="nowrap">
            <Tooltip label={scheme === 'dark' ? 'Temă luminoasă' : 'Temă întunecată'}>
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label="Schimbă tema"
                onClick={() => setColorScheme(scheme === 'dark' ? 'light' : 'dark')}
              >
                {scheme === 'dark' ? <IconSun size={20} /> : <IconMoon size={20} />}
              </ActionIcon>
            </Tooltip>
            <Menu position="bottom-end">
              <Menu.Target>
                <UnstyledButton aria-label="Meniu utilizator">
                  <Group gap={6} wrap="nowrap">
                    <IconUser size={20} />
                    <Stack gap={0} visibleFrom="sm">
                      <Text size="sm" fw={500}>
                        {utilizator?.numeComplet}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {utilizator && ROL_LABELS[utilizator.rol]}
                      </Text>
                    </Stack>
                    <IconChevronDown size={14} />
                  </Group>
                </UnstyledButton>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>
                  {utilizator?.numeComplet} · {utilizator && ROL_LABELS[utilizator.rol]}
                </Menu.Label>
                <Menu.Item
                  component={Link}
                  to="/profil"
                  leftSection={<IconUser size={16} />}
                  onClick={close}
                >
                  Profil
                </Menu.Item>
                <Menu.Item
                  color="red"
                  leftSection={<IconLogout size={16} />}
                  onClick={() => {
                    if (window.dispatchEvent(new Event(BEFORE_LOGOUT_EVENT, { cancelable: true })))
                      logout();
                    else
                      confirmAction({
                        title: 'Modificări nesalvate',
                        message: 'Aveți modificări nesalvate. Închideți fără să salvați?',
                        confirmLabel: 'Deconectare fără salvare',
                        onConfirm: logout,
                      });
                  }}
                >
                  Deconectare
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="sm">
        <AppShell.Section grow component={ScrollArea}>
          {groups.map((group) => {
            const items = navigation.filter(
              (item) => item.group === group && hasRole(...item.roles),
            );
            if (!items.length) return null;
            return (
              <div key={group}>
                {group && (
                  <Text size="xs" fw={600} c="dimmed" tt="uppercase" mt="lg" mb="xs" px="sm">
                    {group}
                  </Text>
                )}
                {items.map((item) => (
                  <NavLink
                    key={item.path}
                    component={Link}
                    to={item.path}
                    label={item.label}
                    leftSection={<item.icon size={19} />}
                    active={
                      item.path === '/'
                        ? location.pathname === '/'
                        : location.pathname === item.path ||
                          location.pathname.startsWith(`${item.path}/`)
                    }
                    onClick={close}
                  />
                ))}
              </div>
            );
          })}
        </AppShell.Section>
      </AppShell.Navbar>
      <AppShell.Main>
        <Container size="xl" px={0}>
          <Outlet />
        </Container>
      </AppShell.Main>
    </AppShell>
  );
}
