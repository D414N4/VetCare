import { describe, expect, it } from 'vitest';
import {
  cancelReasonError,
  CANCEL_REASON_MESSAGE,
  canCancel,
  canIssue,
  canPay,
  invoiceApiParams,
  nextStatuses,
  pdfFilename,
  readInvoiceParams,
} from './common';
import { clinicNow } from '../../utils/dates';

describe('facturi — parametri și permisiuni', () => {
  it('folosește implicit ultimele 30 de zile, toate statusurile și sortarea după data emiterii desc', () => {
    const params = readInvoiceParams(new URLSearchParams(), 'receptie');
    expect(params).toMatchObject({
      tab: 'facturi',
      sort: 'dataEmiterii',
      order: 'desc',
      status: ['emisa', 'platita', 'anulata'],
      de: clinicNow().subtract(29, 'day').format('YYYY-MM-DD'),
      pana: clinicNow().format('YYYY-MM-DD'),
    });
    expect(invoiceApiParams(params).getAll('status')).toEqual([]);
  });

  it('trimite statusurile selectate ca parametru repetat și ignoră valorile invalide', () => {
    const params = readInvoiceParams(
      new URLSearchParams('status=platita&status=emisa&status=x&metodaPlata=card&de=&pana='),
      'admin',
    );
    expect(params.status).toEqual(['emisa', 'platita']);
    const api = invoiceApiParams(params);
    expect(api.getAll('status')).toEqual(['emisa', 'platita']);
    expect(api.get('metodaPlata')).toBe('card');
    expect(api.has('de')).toBe(false);
    expect(api.has('pana')).toBe(false);
  });

  it('nu lasă grupul de statusuri gol: deselectarea ultimului revine la toate', () => {
    expect(nextStatuses([])).toEqual(['emisa', 'platita', 'anulata']);
    expect(nextStatuses(['anulata'])).toEqual(['anulata']);
  });

  it('tab-ul „De emis” este doar pentru admin și recepție', () => {
    const search = new URLSearchParams('tab=de-emis');
    expect(readInvoiceParams(search, 'admin').tab).toBe('de-emis');
    expect(readInvoiceParams(search, 'receptie').tab).toBe('de-emis');
    expect(readInvoiceParams(search, 'medic').tab).toBe('facturi');
  });

  it('BR-40: emiterea este disponibilă doar pentru admin și recepție', () => {
    expect(canIssue('admin')).toBe(true);
    expect(canIssue('receptie')).toBe(true);
    expect(canIssue('medic')).toBe(false);
  });

  it('BR-43: încasarea doar din emisă (A R), anularea doar de admin din emisă sau plătită', () => {
    expect(canPay('receptie', 'emisa')).toBe(true);
    expect(canPay('receptie', 'platita')).toBe(false);
    expect(canPay('medic', 'emisa')).toBe(false);
    expect(canCancel('admin', 'emisa')).toBe(true);
    expect(canCancel('admin', 'platita')).toBe(true);
    expect(canCancel('admin', 'anulata')).toBe(false);
    expect(canCancel('receptie', 'emisa')).toBe(false);
  });

  it('BR-43: motivul anulării are între 5 și 255 de caractere după trim', () => {
    expect(cancelReasonError('  abc  ')).toBe(CANCEL_REASON_MESSAGE);
    expect(cancelReasonError('Date greșite')).toBeUndefined();
    expect(cancelReasonError('x'.repeat(256))).toBe(CANCEL_REASON_MESSAGE);
  });

  it('numește fișierul PDF după numărul facturii', () => {
    expect(pdfFilename('VC-2026-000123')).toBe('Factura-VC-2026-000123.pdf');
  });
});
