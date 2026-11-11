import { Card, Group, Stack, Text, Title, type MantineColor } from '@mantine/core';
import { IconArrowDownRight, IconArrowUpRight, IconFileSpreadsheet } from '@tabler/icons-react';
import { Button } from '@mantine/core';
import { Link } from 'react-router';
import { ResponsiveContainer } from 'recharts';
import type { ReactElement, ReactNode } from 'react';
import { exportCsv, type CsvColumn } from '../utils/csv';
import { EmptyState } from './States';

export interface KpiCardProps {
  title: string;
  value: ReactNode;
  subtext?: string;
  variation?: { value: string; positive: boolean };
  icon?: ReactNode;
  href?: string;
  /** Culoarea valorii, pentru indicatorii de stare (critic, restant…). */
  color?: MantineColor;
}
export function KpiCard({ title, value, subtext, variation, icon, href, color }: KpiCardProps) {
  const content = (
    <Stack gap="xs">
      <Group justify="space-between" align="flex-start" wrap="nowrap" gap="xs">
        <Text size="sm" c="dimmed">
          {title}
        </Text>
        {icon}
      </Group>
      <Text size="xl" fw={700} c={color}>
        {value}
      </Text>
      {subtext && (
        <Text size="sm" c="dimmed">
          {subtext}
        </Text>
      )}
      {variation && (
        <Group gap={4} c={variation.positive ? 'teal' : 'red'}>
          {variation.positive ? <IconArrowUpRight size={16} /> : <IconArrowDownRight size={16} />}
          <Text size="sm">{variation.value}</Text>
        </Group>
      )}
    </Stack>
  );
  return href ? (
    <Card component={Link} to={href} style={{ textDecoration: 'none' }}>
      {content}
    </Card>
  ) : (
    <Card>{content}</Card>
  );
}
export function ChartCard({
  title,
  filters,
  empty = false,
  children,
}: {
  title: string;
  filters?: ReactNode;
  empty?: boolean;
  children: ReactElement;
}) {
  return (
    <Card>
      <Group justify="space-between" mb="md">
        <Title order={3} size="h4">
          {title}
        </Title>
        {filters}
      </Group>
      {empty ? (
        <EmptyState text="Nu există date pentru perioada aleasă." />
      ) : (
        <ResponsiveContainer width="100%" height={300}>
          {children}
        </ResponsiveContainer>
      )}
    </Card>
  );
}
export function ExportCsvButton<T>({
  filename,
  columns,
  rows,
  disabled,
  label = 'Export CSV',
}: {
  filename: string;
  columns: CsvColumn<T>[];
  rows: T[];
  disabled?: boolean;
  label?: string;
}) {
  return (
    <Button
      variant="default"
      disabled={disabled || rows.length === 0}
      leftSection={<IconFileSpreadsheet size={16} />}
      onClick={() => exportCsv(filename, columns, rows)}
    >
      {label}
    </Button>
  );
}
