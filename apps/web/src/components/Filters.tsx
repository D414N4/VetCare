import { Button, Group, Menu, SegmentedControl, Stack, Text } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { calendarDay } from '../utils/dates';

export type ActivValue = 'true' | 'false' | 'toate';
export function ActivFilter({
  value,
  onChange,
}: {
  value: ActivValue;
  onChange: (value: ActivValue) => void;
}) {
  return (
    <Stack gap={4}>
      <Text size="sm" fw={500}>
        Stare
      </Text>
      <SegmentedControl
        aria-label="Stare"
        value={value}
        onChange={(next) => {
          if (next === 'true' || next === 'false' || next === 'toate') onChange(next);
        }}
        data={[
          { value: 'true', label: 'Active' },
          { value: 'false', label: 'Inactive' },
          { value: 'toate', label: 'Toate' },
        ]}
      />
    </Stack>
  );
}
export type DateRange = [string | null, string | null];
export interface DateRangePreset {
  label: string;
  value: DateRange;
}
export function DateRangeFilter({
  value,
  onChange,
  label = 'Perioadă',
  presets = defaultPresets(),
  clearable = true,
}: {
  value: DateRange;
  onChange: (value: DateRange) => void;
  label?: string;
  presets?: DateRangePreset[];
  clearable?: boolean;
}) {
  return (
    <Group align="end">
      <DatePickerInput
        type="range"
        label={label}
        value={value}
        onChange={onChange}
        clearable={clearable}
        valueFormat="DD.MM.YYYY"
      />
      <Menu>
        <Menu.Target>
          <Button variant="default">Perioade rapide</Button>
        </Menu.Target>
        <Menu.Dropdown>
          {presets.map((preset) => (
            <Menu.Item key={preset.label} onClick={() => onChange(preset.value)}>
              {preset.label}
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>
    </Group>
  );
}
function defaultPresets(): DateRangePreset[] {
  const today = calendarDay();
  return [
    { label: 'Azi', value: [today.format('YYYY-MM-DD'), today.format('YYYY-MM-DD')] },
    {
      label: 'Ultimele 7 zile',
      value: [today.subtract(6, 'day').format('YYYY-MM-DD'), today.format('YYYY-MM-DD')],
    },
    {
      label: 'Luna curentă',
      value: [
        today.startOf('month').format('YYYY-MM-DD'),
        today.endOf('month').format('YYYY-MM-DD'),
      ],
    },
    {
      label: 'Anul curent',
      value: [today.startOf('year').format('YYYY-MM-DD'), today.endOf('year').format('YYYY-MM-DD')],
    },
  ];
}
