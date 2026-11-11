import { useState } from 'react';
import { Badge, Button, Card, Group, NumberInput, Stack, Table, Text, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import type { ConsultatieDto, PrescriptieDto } from '@vetcare/shared';
import { CATEGORIE_SERVICIU_LABELS } from '@vetcare/shared';
import { confirmAction, DateText, Money, ServiciuSelect } from '../../components';
import { applyFormErrors, notifyError } from '../../utils/errors';
import { formatQuantity } from '../../utils/format';
import { useConsultatieMutation } from './api';
import { PrescriptieModal } from './PrescriptieModal';
import { VaccinClinicModal } from './VaccinClinicModal';
import { VaccinareEditModal } from '../vaccinari/VaccinareForm';

export const validServiceQuantity = (value: number | string) =>
  Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 99;
export const quantityToCommit = (draft: number | string, current: number) =>
  validServiceQuantity(draft) && Number(draft) !== current ? Number(draft) : null;

function ServiceQuantityInput({
  label,
  quantity,
  disabled,
  onCommit,
}: {
  label: string;
  quantity: number;
  disabled: boolean;
  onCommit: (value: number) => void;
}) {
  // Typing produces intermediate values (12 → 1 → 15); only the final value is saved.
  const [draft, setDraft] = useState<number | string>(quantity);
  const commit = () => {
    const value = quantityToCommit(draft, quantity);
    if (value === null) setDraft(quantity);
    else onCommit(value);
  };
  return (
    <NumberInput
      aria-label={label}
      w={90}
      min={1}
      max={99}
      allowDecimal={false}
      value={draft}
      disabled={disabled}
      onChange={setDraft}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit();
      }}
    />
  );
}

export function ClinicalLines({ dto, locked }: { dto: ConsultatieDto; locked: boolean }) {
  const mutation = useConsultatieMutation(dto.id);
  const [prescription, setPrescription] = useState<PrescriptieDto | null | undefined>();
  const [vaccination, setVaccination] = useState<number | null | undefined>();
  const form = useForm({
    initialValues: { serviciuId: null as number | null, cantitate: 1 as number | string },
    validate: {
      serviciuId: (value) => (value ? null : 'Serviciul este obligatoriu.'),
      cantitate: (value) =>
        validServiceQuantity(value) ? null : 'Cantitatea trebuie să fie între 1 și 99.',
    },
  });
  const editable = dto.poateModifica;
  const busy = locked || mutation.isPending;
  const remove = (path: string, message: string) =>
    confirmAction({
      title: 'Confirmă ștergerea',
      message,
      confirmLabel: 'Șterge',
      onConfirm: async () => {
        await mutation.mutateAsync({ method: 'delete', path });
      },
    });
  const editVaccination = dto.vaccinari.find((item) => item.id === vaccination);
  return (
    <>
      <Card withBorder>
        <Stack>
          <Title order={3}>Servicii prestate</Title>
          {dto.servicii.length ? (
            <Table.ScrollContainer minWidth={620}>
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    {[
                      'Serviciu',
                      'Categorie',
                      'Cantitate',
                      'Preț aplicat',
                      'Valoare',
                      ...(editable ? ['Acțiuni'] : []),
                    ].map((label) => (
                      <Table.Th key={label}>{label}</Table.Th>
                    ))}
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {dto.servicii.map((line) => (
                    <Table.Tr key={line.id}>
                      <Table.Td>{line.denumire}</Table.Td>
                      <Table.Td>{CATEGORIE_SERVICIU_LABELS[line.categorie]}</Table.Td>
                      <Table.Td>
                        {editable ? (
                          <ServiceQuantityInput
                            key={`${line.id}-${line.cantitate}`}
                            label={`Cantitate ${line.denumire}`}
                            quantity={line.cantitate}
                            disabled={busy}
                            onCommit={(cantitate) =>
                              mutation.mutate(
                                {
                                  method: 'patch',
                                  path: `/servicii/${line.id}`,
                                  body: { cantitate },
                                },
                                { onError: notifyError },
                              )
                            }
                          />
                        ) : (
                          line.cantitate
                        )}
                      </Table.Td>
                      <Table.Td>
                        <Money value={line.pretAplicat} />
                      </Table.Td>
                      <Table.Td>
                        <Money value={line.valoare} />
                      </Table.Td>
                      {editable && (
                        <Table.Td>
                          <Button
                            color="red"
                            variant="subtle"
                            disabled={busy}
                            onClick={() =>
                              remove(`/servicii/${line.id}`, `Ștergeți serviciul ${line.denumire}?`)
                            }
                          >
                            Șterge
                          </Button>
                        </Table.Td>
                      )}
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          ) : (
            <Text c="dimmed">Nu există servicii prestate.</Text>
          )}
          {editable && (
            <form
              onSubmit={form.onSubmit(async (values) => {
                try {
                  await mutation.mutateAsync({
                    path: '/servicii',
                    body: { serviciuId: values.serviciuId, cantitate: Number(values.cantitate) },
                  });
                  form.reset();
                } catch (error) {
                  applyFormErrors(form, error);
                }
              })}
            >
              <Group align="end">
                <ServiciuSelect
                  required
                  disabled={busy}
                  disabledIds={dto.servicii.map((line) => line.serviciuId)}
                  value={form.values.serviciuId}
                  onChange={(value) => form.setFieldValue('serviciuId', value)}
                  error={form.errors.serviciuId}
                />
                <NumberInput
                  label="Cantitate"
                  w={100}
                  min={1}
                  max={99}
                  allowDecimal={false}
                  disabled={busy}
                  {...form.getInputProps('cantitate')}
                />
                <Button type="submit" disabled={busy}>
                  Adaugă
                </Button>
              </Group>
            </form>
          )}
        </Stack>
      </Card>
      <Card withBorder>
        <Stack>
          <Group justify="space-between">
            <Title order={3}>Prescripții</Title>
            {editable && (
              <Button variant="light" disabled={busy} onClick={() => setPrescription(null)}>
                Adaugă prescripție
              </Button>
            )}
          </Group>
          {dto.prescriptii.length ? (
            <Table.ScrollContainer minWidth={800}>
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    {[
                      'Medicament',
                      'Cantitate',
                      'Doză',
                      'Durată (zile)',
                      'Instrucțiuni',
                      'Eliberat',
                      'Valoare',
                      ...(editable ? ['Acțiuni'] : []),
                    ].map((label) => (
                      <Table.Th key={label}>{label}</Table.Th>
                    ))}
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {dto.prescriptii.map((line) => (
                    <Table.Tr key={line.id}>
                      <Table.Td>{line.denumire}</Table.Td>
                      <Table.Td>{formatQuantity(line.cantitate, line.unitateMasura)}</Table.Td>
                      <Table.Td>{line.doza}</Table.Td>
                      <Table.Td>{line.durataZile ?? '—'}</Table.Td>
                      <Table.Td>{line.instructiuni ?? '—'}</Table.Td>
                      <Table.Td>
                        <Badge color={line.eliberat ? 'teal' : 'gray'}>
                          {line.eliberat ? 'Din clinică' : 'Rețetă'}
                        </Badge>
                      </Table.Td>
                      <Table.Td>
                        <Money value={line.valoare} />
                      </Table.Td>
                      {editable && (
                        <Table.Td>
                          <Group gap="xs" wrap="nowrap">
                            <Button
                              variant="subtle"
                              disabled={busy}
                              onClick={() => setPrescription(line)}
                            >
                              Editează
                            </Button>
                            <Button
                              color="red"
                              variant="subtle"
                              disabled={busy}
                              onClick={() =>
                                remove(
                                  `/prescriptii/${line.id}`,
                                  `Ștergeți prescripția ${line.denumire}?${line.eliberat ? ' Cantitatea va fi readăugată în stoc.' : ''}`,
                                )
                              }
                            >
                              Șterge
                            </Button>
                          </Group>
                        </Table.Td>
                      )}
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          ) : (
            <Text c="dimmed">Nu există prescripții.</Text>
          )}
        </Stack>
      </Card>
      <Card withBorder>
        <Stack>
          <Group justify="space-between">
            <Title order={3}>Vaccinări</Title>
            {editable && (
              <Button variant="light" disabled={busy} onClick={() => setVaccination(null)}>
                Adaugă vaccinare
              </Button>
            )}
          </Group>
          {dto.vaccinari.length ? (
            <Table.ScrollContainer minWidth={500}>
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    {['Vaccin', 'Serie lot', 'Rapel', ...(editable ? ['Acțiuni'] : [])].map(
                      (label) => (
                        <Table.Th key={label}>{label}</Table.Th>
                      ),
                    )}
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {dto.vaccinari.map((line) => (
                    <Table.Tr key={line.id}>
                      <Table.Td>{line.vaccin}</Table.Td>
                      <Table.Td>{line.serieLot ?? '—'}</Table.Td>
                      <Table.Td>
                        <DateText value={line.dataRapel} />
                      </Table.Td>
                      {editable && (
                        <Table.Td>
                          <Group gap="xs" wrap="nowrap">
                            <Button
                              variant="subtle"
                              disabled={busy}
                              onClick={() => setVaccination(line.id)}
                            >
                              Editează
                            </Button>
                            <Button
                              color="red"
                              variant="subtle"
                              disabled={busy}
                              onClick={() =>
                                remove(
                                  `/vaccinari/${line.id}`,
                                  `Ștergeți vaccinarea ${line.vaccin}? O doză va fi readăugată în stoc.`,
                                )
                              }
                            >
                              Șterge
                            </Button>
                          </Group>
                        </Table.Td>
                      )}
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          ) : (
            <Text c="dimmed">Nu există vaccinări.</Text>
          )}
        </Stack>
      </Card>
      {editable && prescription !== undefined && (
        <PrescriptieModal
          key={prescription?.id ?? 'new'}
          consultatieId={dto.id}
          prescription={prescription ?? undefined}
          onClose={() => setPrescription(undefined)}
        />
      )}
      {editable && vaccination === null && (
        <VaccinClinicModal
          consultatieId={dto.id}
          dataOra={dto.dataOra}
          onClose={() => setVaccination(undefined)}
        />
      )}
      {editable && editVaccination && (
        <VaccinareEditModal
          vaccination={editVaccination}
          onClose={() => setVaccination(undefined)}
        />
      )}
    </>
  );
}
