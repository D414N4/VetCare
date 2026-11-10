import { Button, Center, Stack, Text, ThemeIcon } from '@mantine/core';
import { IconAlertCircle, IconInbox } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { getErrorMessage } from '../utils/errors';

export function EmptyState({
  text = 'Nu există înregistrări.',
  action,
}: {
  text?: string;
  action?: ReactNode;
}) {
  return (
    <Center p="xl">
      <Stack align="center" gap="sm">
        <ThemeIcon size="xl" variant="light" color="gray">
          <IconInbox />
        </ThemeIcon>
        <Text ta="center" c="dimmed">
          {text}
        </Text>
        {action}
      </Stack>
    </Center>
  );
}
export function ErrorState({
  error,
  text,
  onRetry,
}: {
  error?: unknown;
  text?: string;
  onRetry?: () => void;
}) {
  return (
    <Center p="xl">
      <Stack align="center" gap="sm" role="alert">
        <ThemeIcon size="xl" variant="light" color="red">
          <IconAlertCircle />
        </ThemeIcon>
        <Text ta="center">{text ?? getErrorMessage(error)}</Text>
        {onRetry && (
          <Button variant="light" onClick={onRetry}>
            Reîncearcă
          </Button>
        )}
      </Stack>
    </Center>
  );
}
