import { PasswordInput, Progress, Stack, Text } from '@mantine/core';
import { MESAJ_PAROLA } from '@vetcare/shared';
import type { UseFormReturnType } from '@mantine/form';

export function PasswordStrength({ value }: { value: string }) {
  const criteria = [
    { valid: value.length >= 8 && value.length <= 72, label: '8–72 de caractere' },
    { valid: /[A-Za-z]/.test(value), label: 'Cel puțin o literă' },
    { valid: /\d/.test(value), label: 'Cel puțin o cifră' },
  ];
  const score = criteria.filter((item) => item.valid).length;
  return (
    <Stack gap={4} aria-label="Complexitatea parolei">
      <Progress
        value={(score / 3) * 100}
        color={score === 3 ? 'teal' : 'orange'}
        aria-label="Cerințe îndeplinite pentru parolă"
      />
      {criteria.map((item) => (
        <Text key={item.label} size="xs" c={item.valid ? 'teal' : 'dimmed'}>
          {item.valid ? '✓' : '○'} {item.label}
        </Text>
      ))}
    </Stack>
  );
}
export const passwordVisibility = { 'aria-label': 'Arată sau ascunde parola' };
export function NewPasswordFields({
  form,
  disabled,
}: {
  form: UseFormReturnType<{ parolaNoua: string; confirmare: string }>;
  disabled?: boolean;
}) {
  return (
    <>
      <PasswordInput
        label="Parolă nouă"
        required
        autoComplete="new-password"
        description={MESAJ_PAROLA}
        disabled={disabled}
        visibilityToggleButtonProps={passwordVisibility}
        {...form.getInputProps('parolaNoua')}
      />
      <PasswordStrength value={form.values.parolaNoua} />
      <PasswordInput
        label="Confirmă parola"
        required
        autoComplete="new-password"
        disabled={disabled}
        visibilityToggleButtonProps={passwordVisibility}
        {...form.getInputProps('confirmare')}
      />
    </>
  );
}
