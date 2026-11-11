import { Badge, Text } from '@mantine/core';
import { formatDate, formatDateTime, formatMoney, formatTime } from '../utils/format';
import { clinicDate } from '../utils/dates';

const states: Record<string, Record<string, [string, string]>> = {
  programare: {
    programata: ['blue', 'Programată'],
    efectuata: ['teal', 'Efectuată'],
    anulata: ['gray', 'Anulată'],
    neprezentat: ['orange', 'Neprezentat'],
  },
  factura: {
    emisa: ['yellow', 'Emisă'],
    platita: ['teal', 'Plătită'],
    anulata: ['gray', 'Anulată'],
  },
  stoc: { critic: ['red', 'Critic'], atentie: ['orange', 'Atenție'], ok: ['teal', 'Suficient'] },
  consultatie: { deschisa: ['blue', 'Deschisă'], inchisa: ['gray', 'Închisă'] },
  rapel: {
    restant: ['red', 'Restant'],
    curand: ['orange', 'Curând'],
    valabil: ['teal', 'Valabil'],
    efectuat: ['gray', 'Efectuat'],
    fara: ['gray', 'Fără rapel'],
  },
  activ: { true: ['teal', 'Activ'], false: ['gray', 'Inactiv'] },
};
/** UI §2: „Inactiv” are varianta outline; rapelul efectuat e gri plin, „fără rapel” gri deschis. */
function badgeVariant(kind: string, value: string) {
  if (kind === 'activ' && value === 'false') return 'outline';
  if (kind === 'rapel' && value === 'efectuat') return 'filled';
  return 'light';
}
export function StatusBadge({
  kind,
  value,
}: {
  kind: 'programare' | 'factura' | 'stoc' | 'consultatie' | 'rapel' | 'activ';
  value: string | boolean;
}) {
  const [color, label] = states[kind][String(value)] ?? ['gray', String(value)];
  return (
    <Badge color={color} variant={badgeVariant(kind, String(value))}>
      {label}
    </Badge>
  );
}
export function Money({ value }: { value: number }) {
  return (
    <Text
      component="span"
      inherit
      ta="right"
      style={{ display: 'inline-block', width: '100%', fontVariantNumeric: 'tabular-nums' }}
    >
      {formatMoney(value)}
    </Text>
  );
}
export function DateText({
  value,
  format = 'date',
}: {
  value: string | null;
  format?: 'date' | 'datetime' | 'time' | 'relative';
}) {
  if (!value) return <>—</>;
  const text =
    format === 'relative'
      ? clinicDate(value).fromNow()
      : format === 'datetime'
        ? formatDateTime(value)
        : format === 'time'
          ? formatTime(value)
          : formatDate(value);
  return <time dateTime={value}>{text}</time>;
}
