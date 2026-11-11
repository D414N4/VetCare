import type { MetodaPlata, Rol, StatusFactura } from '@vetcare/shared';
import { readCatalogParams } from '../medici/catalog';
import { calendarDay, clinicNow } from '../../utils/dates';
import { validDate } from '../consultatii/common';

export const invoiceSorts = ['dataEmiterii', 'numar', 'total'] as const;
export const invoiceStatuses: StatusFactura[] = ['emisa', 'platita', 'anulata'];
export const paymentMethods: MetodaPlata[] = ['numerar', 'card', 'transfer'];
export const CANCEL_REASON_MESSAGE =
  'Motivul anulării trebuie să aibă între 5 și 255 de caractere.';
export const cancelReasonError = (reason: string) =>
  reason.trim().length < 5 || reason.trim().length > 255 ? CANCEL_REASON_MESSAGE : undefined;
export const CANCEL_NOTE = 'După anulare, consultația poate fi redeschisă și refacturată.';

export interface InvoiceParams {
  tab: 'facturi' | 'de-emis';
  page: number;
  pageSize: number;
  sort: (typeof invoiceSorts)[number];
  order: 'asc' | 'desc';
  search: string;
  de?: string;
  pana?: string;
  status: StatusFactura[];
  metodaPlata?: MetodaPlata;
}

const isMethod = (value: string | null): value is MetodaPlata =>
  value !== null && (paymentMethods as string[]).includes(value);

export const canIssue = (rol: Rol | undefined) => rol === 'admin' || rol === 'receptie';
export const canPay = (rol: Rol | undefined, status: StatusFactura) =>
  canIssue(rol) && status === 'emisa';
export const canCancel = (rol: Rol | undefined, status: StatusFactura) =>
  rol === 'admin' && status !== 'anulata';
export const pdfFilename = (numar: string) => `Factura-${numar}.pdf`;

export function nextStatuses(selected: string[]): StatusFactura[] {
  const valid = invoiceStatuses.filter((value) => selected.includes(value));
  return valid.length === 0 ? [...invoiceStatuses] : valid;
}

export function readInvoiceParams(search: URLSearchParams, rol?: Rol): InvoiceParams {
  const base = readCatalogParams(search, invoiceSorts);
  const de = search.get('de');
  const pana = search.get('pana');
  const metoda = search.get('metodaPlata');
  return {
    tab: search.get('tab') === 'de-emis' && canIssue(rol) ? 'de-emis' : 'facturi',
    page: base.page,
    pageSize: base.pageSize,
    sort: base.sort,
    order: search.get('order') === 'asc' ? 'asc' : 'desc',
    search: base.search,
    de:
      de === ''
        ? undefined
        : de && validDate(de)
          ? de
          : calendarDay().subtract(29, 'day').format('YYYY-MM-DD'),
    pana:
      pana === '' ? undefined : pana && validDate(pana) ? pana : clinicNow().format('YYYY-MM-DD'),
    status: nextStatuses(search.getAll('status')),
    metodaPlata: isMethod(metoda) ? metoda : undefined,
  };
}

/** Toate statusurile selectate înseamnă fără filtru; `status` se repetă (`status=a&status=b`). */
export function invoiceApiParams(params: InvoiceParams): URLSearchParams {
  const result = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
    sort: params.sort,
    order: params.order,
  });
  if (params.search) result.set('search', params.search);
  if (params.de) result.set('de', params.de);
  if (params.pana) result.set('pana', params.pana);
  if (params.metodaPlata) result.set('metodaPlata', params.metodaPlata);
  if (params.status.length < invoiceStatuses.length)
    for (const value of params.status) result.append('status', value);
  return result;
}
