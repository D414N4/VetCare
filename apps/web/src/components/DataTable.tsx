import {
  ActionIcon,
  Box,
  Group,
  Pagination,
  Popover,
  Select,
  Skeleton,
  Stack,
  Table,
  Text,
  UnstyledButton,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconArrowDown, IconArrowsSort, IconArrowUp, IconDots } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { EmptyState } from './States';

export interface DataColumn<T> {
  key: keyof T & string;
  header: string;
  render?: (row: T) => ReactNode;
  sortable?: boolean;
  width?: number | string;
  align?: 'left' | 'center' | 'right';
  /** Coloană secundară: ascunsă cât meniul lateral e vizibil și ecranul e mai îngust decât pragul. */
  hiddenBelow?: CompactBreakpoint;
}
export type CompactBreakpoint = 'md' | 'lg';

/** Clasa care ascunde o celulă pe ecranele cu meniu lateral mai înguste decât pragul. */
export function compactClass(breakpoint?: CompactBreakpoint): string | undefined {
  return breakpoint ? `vetcare-from-${breakpoint}` : undefined;
}

function RowActions({ children }: { children: ReactNode }) {
  const [opened, { close, toggle }] = useDisclosure(false);
  return (
    <Popover
      opened={opened}
      onChange={(value) => !value && close()}
      position="bottom-end"
      shadow="md"
      keepMounted
      withinPortal={false}
      floatingStrategy="fixed"
    >
      <Popover.Target>
        <ActionIcon variant="subtle" color="gray" aria-label="Acțiuni" onClick={toggle}>
          <IconDots size={18} />
        </ActionIcon>
      </Popover.Target>
      <Popover.Dropdown p={4}>
        <Stack gap={2} align="stretch" onClick={close} className="vetcare-row-actions">
          {children}
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
export interface DataTableProps<T extends { id: number | string }> {
  columns: DataColumn<T>[];
  rows: T[];
  loading?: boolean;
  total: number;
  page: number;
  pageSize: number;
  sort?: string;
  order?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
  onRowClick?: (row: T) => void;
  actions?: (row: T) => ReactNode;
  emptyText?: string;
  emptyAction?: ReactNode;
}
export function DataTable<T extends { id: number | string }>({
  columns,
  rows,
  loading,
  total,
  page,
  pageSize,
  sort,
  order,
  onSort,
  onPage,
  onPageSize,
  onRowClick,
  actions,
  emptyText,
  emptyAction,
}: DataTableProps<T>) {
  return (
    <Stack>
      <Table.ScrollContainer minWidth={720}>
        <Table highlightOnHover verticalSpacing="sm" aria-busy={loading}>
          <Table.Thead>
            <Table.Tr>
              {columns.map((column) => (
                <Table.Th
                  key={column.key}
                  className={compactClass(column.hiddenBelow)}
                  w={column.width}
                  ta={column.align}
                  aria-sort={
                    column.sortable
                      ? sort === column.key
                        ? order === 'desc'
                          ? 'descending'
                          : 'ascending'
                        : 'none'
                      : undefined
                  }
                >
                  {column.sortable ? (
                    <UnstyledButton
                      onClick={() => onSort?.(column.key)}
                      aria-label={`Sortează după ${column.header}`}
                    >
                      <Group gap={4} wrap="nowrap">
                        {column.header}
                        {sort === column.key ? (
                          order === 'desc' ? (
                            <IconArrowDown size={14} />
                          ) : (
                            <IconArrowUp size={14} />
                          )
                        ) : (
                          <IconArrowsSort size={14} />
                        )}
                      </Group>
                    </UnstyledButton>
                  ) : (
                    column.header
                  )}
                </Table.Th>
              ))}
              {actions && (
                <Table.Th ta="right" w={60}>
                  <Text span size="sm" fw={700} className="vetcare-visually-hidden">
                    Acțiuni
                  </Text>
                </Table.Th>
              )}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {loading
              ? Array.from({ length: 5 }, (_, i) => (
                  <Table.Tr key={i}>
                    {Array.from({ length: columns.length + (actions ? 1 : 0) }, (_, j) => (
                      <Table.Td key={j} className={compactClass(columns[j]?.hiddenBelow)}>
                        <Skeleton h={24} />
                      </Table.Td>
                    ))}
                  </Table.Tr>
                ))
              : rows.map((row) => (
                  <Table.Tr
                    key={row.id}
                    onClick={() => onRowClick?.(row)}
                    style={onRowClick ? { cursor: 'pointer' } : undefined}
                  >
                    {columns.map((column) => (
                      <Table.Td
                        key={column.key}
                        ta={column.align}
                        className={compactClass(column.hiddenBelow)}
                      >
                        {column.render ? column.render(row) : String(row[column.key] ?? '—')}
                      </Table.Td>
                    ))}
                    {actions && (
                      <Table.Td onClick={(event) => event.stopPropagation()}>
                        <Group justify="end" wrap="nowrap">
                          <RowActions>{actions(row)}</RowActions>
                        </Group>
                      </Table.Td>
                    )}
                  </Table.Tr>
                ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      {!loading && rows.length === 0 && <EmptyState text={emptyText} action={emptyAction} />}
      <Group justify="space-between" wrap="wrap">
        <Text size="sm" c="dimmed">
          {total === 0 ? 0 : Math.min((page - 1) * pageSize + 1, total)}–
          {Math.min(page * pageSize, total)} din {total}
        </Text>
        <Box>
          <Pagination
            total={Math.max(1, Math.ceil(total / pageSize))}
            value={page}
            onChange={onPage}
            size="sm"
            siblings={0}
          />
        </Box>
        <Select
          aria-label="Înregistrări pe pagină"
          w={90}
          data={['10', '20', '50']}
          value={String(pageSize)}
          allowDeselect={false}
          onChange={(value) => {
            if (value) onPageSize(Number(value));
          }}
        />
      </Group>
    </Stack>
  );
}
