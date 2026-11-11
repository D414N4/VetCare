import { useEffect, useImperativeHandle, useState, useSyncExternalStore, type Ref } from 'react';
import { Button, Card, Group, NumberInput, Stack, Text, Textarea, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useQueryClient } from '@tanstack/react-query';
import type { ConsultatieDto } from '@vetcare/shared';
import { useDirtyGuard } from '../../components';
import { applyFormErrors } from '../../utils/errors';
import { Autosave } from './autosave';
import { saveClinical, type ClinicalPatch } from './api';
import { validScale } from './common';

export interface ClinicalValues {
  greutateKg: number | string;
  temperatura: number | string;
  anamneza: string;
  diagnostic: string;
  recomandari: string;
}
export function clinicalValues(dto: ConsultatieDto): ClinicalValues {
  return {
    greutateKg: dto.greutateKg ?? '',
    temperatura: dto.temperatura ?? '',
    anamneza: dto.anamneza ?? '',
    diagnostic: dto.diagnostic ?? '',
    recomandari: dto.recomandari ?? '',
  };
}
export function validateClinical(values: ClinicalValues) {
  const errors: Record<string, string> = {};
  const numeric = (key: 'greutateKg' | 'temperatura', min: number, max: number, scale: number) => {
    if (values[key] === '') return;
    const value = Number(values[key]);
    if (!validScale(value, scale) || value < min || value > max) {
      errors[key] =
        key === 'greutateKg'
          ? 'Greutatea trebuie să fie între 0,01 și 200 kg (maximum 2 zecimale).'
          : 'Temperatura trebuie să fie între 30 și 45 °C (maximum o zecimală).';
    }
  };
  numeric('greutateKg', 0.01, 200, 2);
  numeric('temperatura', 30, 45, 1);
  for (const key of ['anamneza', 'diagnostic', 'recomandari'] as const) {
    if (values[key].length > 5000) errors[key] = 'Textul poate avea cel mult 5000 de caractere.';
  }
  return errors;
}
export function clinicalBody(values: Partial<ClinicalValues>): ClinicalPatch {
  const result: ClinicalPatch = {};
  for (const key of ['greutateKg', 'temperatura'] as const) {
    if (key in values) result[key] = values[key] === '' ? null : Number(values[key]);
  }
  for (const key of ['anamneza', 'diagnostic', 'recomandari'] as const) {
    if (key in values) result[key] = values[key]?.trim() || null;
  }
  return result;
}
export interface ClinicalExamHandle {
  flush: () => Promise<boolean>;
  diagnostic: () => string;
}
export function ClinicalExam({
  dto,
  locked,
  ref,
}: {
  dto: ConsultatieDto;
  locked: boolean;
  ref: Ref<ClinicalExamHandle>;
}) {
  const client = useQueryClient();
  const [initial] = useState(() => clinicalValues(dto));
  const form = useForm<ClinicalValues>({ initialValues: initial, validate: validateClinical });
  const [autosave] = useState(
    () =>
      new Autosave(
        initial,
        (patch) => saveClinical(dto.id, clinicalBody(patch), client),
        (values) => {
          const errors = validateClinical(values);
          form.setErrors(errors);
          return Object.keys(errors).length === 0;
        },
        (error) => applyFormErrors(form, error),
      ),
  );
  const status = useSyncExternalStore(autosave.subscribe, autosave.getStatus, autosave.getStatus);
  useEffect(() => {
    autosave.mount();
    return () => autosave.dispose();
  }, [autosave]);
  useImperativeHandle(
    ref,
    () => ({
      flush: () => autosave.flush(),
      diagnostic: () => form.getValues().diagnostic,
    }),
    [autosave, form],
  );
  const guard = useDirtyGuard(autosave.dirty || status === 'Se salvează…');
  const change = <K extends keyof ClinicalValues>(key: K, value: ClinicalValues[K]) => {
    const next = { ...form.getValues(), [key]: value };
    form.setValues(next);
    autosave.update(next);
  };
  const readOnly = !dto.poateModifica || locked;
  const temperature = Number(form.values.temperatura);
  return (
    <>
      <Card withBorder>
        <Stack>
          <Title order={3}>Examen clinic</Title>
          <Group grow align="start">
            <NumberInput
              label="Greutate (kg)"
              min={0.01}
              max={200}
              decimalScale={2}
              decimalSeparator=","
              allowNegative={false}
              readOnly={readOnly}
              value={form.values.greutateKg}
              error={form.errors.greutateKg}
              onChange={(value) => change('greutateKg', value)}
            />
            <NumberInput
              label="Temperatură (°C)"
              min={30}
              max={45}
              decimalScale={1}
              decimalSeparator=","
              allowNegative={false}
              readOnly={readOnly}
              value={form.values.temperatura}
              error={form.errors.temperatura}
              description={
                form.values.temperatura !== '' && (temperature < 37.5 || temperature > 39.5) ? (
                  <Text component="span" size="xs" c="orange">
                    Valoare în afara intervalului uzual
                  </Text>
                ) : undefined
              }
              onChange={(value) => change('temperatura', value)}
            />
          </Group>
          {(['anamneza', 'diagnostic', 'recomandari'] as const).map((field) => (
            <Textarea
              key={field}
              label={
                field === 'anamneza'
                  ? 'Anamneză'
                  : field === 'diagnostic'
                    ? 'Diagnostic'
                    : 'Recomandări'
              }
              description={field === 'diagnostic' ? 'Necesar la închidere' : undefined}
              autosize
              minRows={3}
              maxLength={5000}
              readOnly={readOnly}
              value={form.values[field]}
              error={form.errors[field]}
              onChange={(event) => change(field, event.currentTarget.value)}
            />
          ))}
          {dto.poateModifica && (
            <Group justify="space-between">
              <Text size="sm" role="status">
                {status}
              </Text>
              <Button
                disabled={!autosave.dirty || locked}
                loading={status === 'Se salvează…'}
                onClick={() => {
                  void autosave.flush();
                }}
              >
                Salvează
              </Button>
            </Group>
          )}
        </Stack>
      </Card>
      {guard}
    </>
  );
}
