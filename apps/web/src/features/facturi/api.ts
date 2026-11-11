import axios from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ConsultatieListItemDto,
  FacturaDto,
  FacturiPageDto,
  MetodaPlata,
} from '@vetcare/shared';
import { api } from '../../api/client';
import { invalidateClinical } from '../consultatii/api';
import { invoiceApiParams, pdfFilename, type InvoiceParams } from './common';

export const facturaKeys = {
  detail: (id: number) => ['facturi', 'detail', id] as const,
  list: (params: object) => ['facturi', 'list', params] as const,
  pending: ['facturi', 'de-emis'] as const,
};

export function useFacturi(params: InvoiceParams, enabled = true) {
  return useQuery({
    queryKey: facturaKeys.list(params),
    queryFn: async () =>
      (await api.get<FacturiPageDto>('/facturi', { params: invoiceApiParams(params) })).data,
    enabled,
  });
}
export function useFacturiProprietar(proprietarId: number) {
  return useQuery({
    queryKey: facturaKeys.list({ proprietarId, pageSize: 5 }),
    queryFn: async () =>
      (
        await api.get<FacturiPageDto>('/facturi', {
          params: { proprietarId, pageSize: 5, sort: 'dataEmiterii', order: 'desc' },
        })
      ).data,
  });
}
export function useDeEmis(enabled = true) {
  return useQuery({
    queryKey: facturaKeys.pending,
    queryFn: async () => (await api.get<ConsultatieListItemDto[]>('/facturi/de-emis')).data,
    enabled,
  });
}
export function useFactura(id: number | null) {
  return useQuery({
    queryKey: facturaKeys.detail(id ?? 0),
    queryFn: async () => (await api.get<FacturaDto>(`/facturi/${id ?? 0}`)).data,
    enabled: id !== null,
  });
}

export type FacturaAction =
  | { kind: 'emite'; consultatieId: number }
  | { kind: 'plateste'; id: number; metodaPlata: MetodaPlata }
  | { kind: 'anuleaza'; id: number; motiv: string };

export function useFacturaMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (action: FacturaAction) => {
      if (action.kind === 'emite')
        return (await api.post<FacturaDto>('/facturi', { consultatieId: action.consultatieId }))
          .data;
      const body =
        action.kind === 'plateste' ? { metodaPlata: action.metodaPlata } : { motiv: action.motiv };
      return (await api.post<FacturaDto>(`/facturi/${action.id}/${action.kind}`, body)).data;
    },
    onSuccess: async (data) => {
      client.setQueryData(facturaKeys.detail(data.id), data);
      await invalidateClinical(client);
    },
  });
}

/** Cu `responseType: 'blob'`, corpul erorii vine ca Blob; îl citim ca JSON ca mesajul API să fie afișat. */
export async function readBlobError(error: unknown): Promise<never> {
  if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
    try {
      error.response.data = JSON.parse(await error.response.data.text()) as unknown;
    } catch {
      // Corpul nu este JSON; rămâne mesajul generic.
    }
  }
  throw error;
}

export async function downloadFacturaPdf(id: number, numar: string) {
  const response = await api
    .get<Blob>(`/facturi/${id}/pdf`, { responseType: 'blob' })
    .catch(readBlobError);
  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = pdfFilename(numar);
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
