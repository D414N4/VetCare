import { clinicNow } from './dates';
import { formatDate } from './format';

export interface CsvColumn<T> {
  header: string;
  value: (row: T) => string | number | boolean | null;
}

export function csvCell(value: string | number | boolean | null): string {
  let text =
    value === null
      ? ''
      : typeof value === 'boolean'
        ? value
          ? 'Da'
          : 'Nu'
        : typeof value === 'number'
          ? (Number.isInteger(value) ? String(value) : value.toFixed(2)).replace('.', ',')
          : value;
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}.*)?$/.test(value)) text = formatDate(value);
    if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  }
  return /[;"\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function buildCsv<T>(columns: CsvColumn<T>[], rows: T[]): string {
  return (
    '\uFEFF' +
    [
      columns.map((column) => csvCell(column.header)).join(';'),
      ...rows.map((row) => columns.map((column) => csvCell(column.value(row))).join(';')),
    ].join('\r\n') +
    '\r\n'
  );
}

export function exportCsv<T>(filename: string, columns: CsvColumn<T>[], rows: T[]): void {
  const url = URL.createObjectURL(
    new Blob([buildCsv(columns, rows)], { type: 'text/csv;charset=utf-8;' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename.replace(/\.csv$/i, '')}_${clinicNow().format('YYYY-MM-DD')}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
