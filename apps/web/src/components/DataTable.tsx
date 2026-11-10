import {
  Box,
  Group,
  Pagination,
  Select,
  Skeleton,
  Stack,
  Table,
  Text,
  UnstyledButton,
} from '@mantine/core';
import { IconArrowDown, IconArrowsSort, IconArrowUp } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { EmptyState } from './States';

export interface DataColumn<T> {
  key: keyof T & string;
  header: string;
  render?: (row: T) => ReactNode;
  sortable?: boolean;
  width?: number | string;
  align?: 'left' | 'center' | 'right';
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
              {actions && <Table.Th ta="right">Acțiuni</Table.Th>}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {loading
              ? Array.from({ length: 5 }, (_, i) => (
                  <Table.Tr key={i}>
                    {Array.from({ length: columns.length + (actions ? 1 : 0) }, (_, j) => (
                      <Table.Td key={j}>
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
                      <Table.Td key={column.key} ta={column.align}>
                        {column.render ? column.render(row) : String(row[column.key] ?? '—')}
                      </Table.Td>
                    ))}
                    {actions && (
                      <Table.Td onClick={(event) => event.stopPropagation()}>
                        <Group justify="end" wrap="nowrap">
                          {actions(row)}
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
