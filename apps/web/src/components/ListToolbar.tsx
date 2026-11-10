import { ActionIcon, Button, Group, TextInput, Tooltip } from '@mantine/core';
import { IconPlus, IconSearch, IconX } from '@tabler/icons-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

export interface ListToolbarProps {
  search: string;
  onSearch: (value: string) => void;
  placeholder?: string;
  filters?: ReactNode;
  addLabel?: string;
  onAdd?: () => void;
}
export function ListToolbar({
  search,
  onSearch,
  placeholder = 'Caută…',
  filters,
  addLabel,
  onAdd,
}: ListToolbarProps) {
  const [value, setValue] = useState(search);
  const callback = useRef(onSearch);
  const external = useRef(search);
  callback.current = onSearch;
  useEffect(() => {
    external.current = search;
    setValue(search);
  }, [search]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (value !== external.current) callback.current(value);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [value]);
  return (
    <Group mb="md" align="end">
      <TextInput
        style={{ flex: '1 1 240px' }}
        label="Căutare"
        placeholder={placeholder}
        leftSection={<IconSearch size={16} />}
        value={value}
        onChange={(event) => setValue(event.currentTarget.value)}
        rightSection={
          value && (
            <Tooltip label="Șterge căutarea">
              <ActionIcon
                variant="subtle"
                aria-label="Șterge căutarea"
                onClick={() => setValue('')}
              >
                <IconX size={16} />
              </ActionIcon>
            </Tooltip>
          )
        }
      />
      {filters}
      {onAdd && (
        <Button leftSection={<IconPlus size={16} />} onClick={onAdd}>
          {addLabel ?? 'Adaugă'}
        </Button>
      )}
    </Group>
  );
}
