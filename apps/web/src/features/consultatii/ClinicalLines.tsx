import { useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Group,
  NumberInput,
  Stack,
  Table,
  Text,
  Title,
  Tooltip,
} from '@mantine/core';
import { IconPencil, IconTrash } from '@tabler/icons-react';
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

function LineAction({
  label,
  danger = false,
  disabled,
  onClick,
}: {
  label: 'Editează' | 'Șterge';
  danger?: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const Icon = danger ? IconTrash : IconPencil;
  return (
    <Tooltip label={label}>
      <ActionIcon
        variant="subtle"
        color={danger ? 'red' : undefined}
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
      >
        <Icon size={18} />
      </ActionIcon>
    </Tooltip>
  );
}

/** Durata și instrucțiunile, afișate sub doză când coloanele lor sunt ascunse. */
export const prescriptionDetails = (line: Pick<PrescriptieDto, 'durataZile' | 'instructiuni'>) =>
  [line.durataZile ? `${line.durataZile} zile` : null, line.instructiuni]
    .filter(Boolean)
    .join(' · ');

const EliberatBadge = ({ eliberat }: { eliberat: boolean }) => (
  <Badge color={eliberat ? 'teal' : 'gray'}>{eliberat ? 'Din clinică' : 'Rețetă'}</Badge>
);

const actionsHeader = (
  <Table.Th key="actiuni">
    <span className="vetcare-visually-hidden">Acțiuni</span>
  </Table.Th>
);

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
              <Table className="vetcare-lines">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Serviciu</Table.Th>
                    <Table.Th className="vetcare-from-md">Categorie</Table.Th>
                    <Table.Th>Cantitate</Table.Th>
                    <Table.Th className="vetcare-from-md">Preț aplicat</Table.Th>
                    <Table.Th>Valoare</Table.Th>
                    {editable && actionsHeader}
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {dto.servicii.map((line) => (
                    <Table.Tr key={line.id}>
                      <Table.Td>{line.denumire}</Table.Td>
                      <Table.Td className="vetcare-nowrap vetcare-from-md">
                        {CATEGORIE_SERVICIU_LABELS[line.categorie]}
                      </Table.Td>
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
                      <Table.Td className="vetcare-nowrap vetcare-from-md">
                        <Money value={line.pretAplicat} />
                      </Table.Td>
                      <Table.Td className="vetcare-nowrap">
                        <Money value={line.valoare} />
                      </Table.Td>
                      {editable && (
                        <Table.Td w={1}>
                          <LineAction
                            label="Șterge"
                            danger
                            disabled={busy}
                            onClick={() =>
                              remove(`/servicii/${line.id}`, `Ștergeți serviciul ${line.denumire}?`)
                            }
                          />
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
              noValidate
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
              <Table className="vetcare-lines">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Medicament</Table.Th>
                    <Table.Th>Cantitate</Table.Th>
                    <Table.Th>Doză</Table.Th>
                    <Table.Th className="vetcare-from-xl">Durată (zile)</Table.Th>
                    <Table.Th className="vetcare-from-xl">Instrucțiuni</Table.Th>
                    <Table.Th className="vetcare-from-md">Eliberat</Table.Th>
                    <Table.Th>Valoare</Table.Th>
                    {editable && actionsHeader}
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {dto.prescriptii.map((line) => (
                    <Table.Tr key={line.id}>
                      <Table.Td>
                        {line.denumire}
                        <div className="vetcare-until-md">
                          <EliberatBadge eliberat={line.eliberat} />
                        </div>
                      </Table.Td>
                      <Table.Td className="vetcare-nowrap">
                        {formatQuantity(line.cantitate, line.unitateMasura)}
                      </Table.Td>
                      <Table.Td>
                        {line.doza}
                        {prescriptionDetails(line) && (
                          <Text size="xs" c="dimmed" className="vetcare-until-xl">
                            {prescriptionDetails(line)}
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td className="vetcare-from-xl">{line.durataZile ?? '—'}</Table.Td>
                      <Table.Td className="vetcare-from-xl">{line.instructiuni ?? '—'}</Table.Td>
                      <Table.Td className="vetcare-from-md">
                        <EliberatBadge eliberat={line.eliberat} />
                      </Table.Td>
                      <Table.Td className="vetcare-nowrap">
                        <Money value={line.valoare} />
                      </Table.Td>
                      {editable && (
                        <Table.Td w={1}>
                          <Group gap={4} wrap="nowrap">
                            <LineAction
                              label="Editează"
                              disabled={busy}
                              onClick={() => setPrescription(line)}
                            />
                            <LineAction
                              label="Șterge"
                              danger
                              disabled={busy}
                              onClick={() =>
                                remove(
                                  `/prescriptii/${line.id}`,
                                  `Ștergeți prescripția ${line.denumire}?${line.eliberat ? ' Cantitatea va fi readăugată în stoc.' : ''}`,
                                )
                              }
                            />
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
              <Table className="vetcare-lines">
                <Table.Thead>
                  <Table.Tr>
                    {['Vaccin', 'Serie lot', 'Rapel'].map((label) => (
                      <Table.Th key={label}>{label}</Table.Th>
                    ))}
                    {editable && actionsHeader}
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
                        <Table.Td w={1}>
                          <Group gap={4} wrap="nowrap">
                            <LineAction
                              label="Editează"
                              disabled={busy}
                              onClick={() => setVaccination(line.id)}
                            />
                            <LineAction
                              label="Șterge"
                              danger
                              disabled={busy}
                              onClick={() =>
                                remove(
                                  `/vaccinari/${line.id}`,
                                  `Ștergeți vaccinarea ${line.vaccin}? O doză va fi readăugată în stoc.`,
                                )
                              }
                            />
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
