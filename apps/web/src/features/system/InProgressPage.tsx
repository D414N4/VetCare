import { Text } from '@mantine/core';
import { useLocation } from 'react-router';
import { navigation } from '../../components/navigation';
import { PageHeader } from '../../components/PageHeader';

export function Component() {
  const { pathname } = useLocation();
  const item =
    navigation.find((entry) => entry.path === pathname) ??
    navigation.find((entry) => entry.path !== '/' && pathname.startsWith(`${entry.path}/`));
  const patient = pathname.startsWith('/animale/');
  const phase = patient ? 8 : (item?.phase ?? 9);
  return (
    <>
      <PageHeader title={patient ? 'Fișa pacientului' : (item?.label ?? 'În lucru')} />
      <Text>
        În lucru — F{phase}. Această funcționalitate va fi disponibilă într-o fază ulterioară.
      </Text>
    </>
  );
}
