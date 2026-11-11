import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { LINII_FACTURA_INDISPONIBILE, type FacturaDto, type Rol } from '@vetcare/shared';
import { facturaKeys } from './api';
import { readInvoiceParams } from './common';
import { Component as FacturiPage } from './FacturiPage';
import { Component as FacturaPage } from './FacturaPage';

const auth = vi.hoisted(() => ({ role: 'admin' as Rol }));
vi.mock('../../auth/useAuth', () => ({
  useAuth: () => ({ utilizator: { id: 1, rol: auth.role, medicId: null } }),
}));

const factura: FacturaDto = {
  id: 5,
  numar: 'VC-2026-000005',
  dataEmiterii: '2026-03-02T10:00:00Z',
  total: 110.08,
  status: 'emisa',
  metodaPlata: null,
  dataPlatii: null,
  consultatieId: 9,
  animal: { id: 3, nume: 'Rex', specie: 'Câine' },
  proprietar: { id: 7, nume: 'Popescu', prenume: 'Ion', telefon: '0722123456' },
  medic: { id: 1, nume: 'Popescu', prenume: 'Ana' },
  motivAnulare: null,
  consultatie: { id: 9, dataOra: '2026-03-02T09:00:00Z', diagnostic: 'Otită' },
  linii: [
    {
      tip: 'serviciu',
      denumire: 'Consultație',
      cantitate: 1,
      unitate: 'buc',
      pretUnitar: 100,
      valoare: 100,
    },
    {
      tip: 'medicament',
      denumire: 'Meloxicam',
      cantitate: 0.5,
      unitate: 'ml',
      pretUnitar: 20.15,
      valoare: 10.08,
    },
  ],
};

function render(role: Rol, path: string, value: FacturaDto = factura) {
  auth.role = role;
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: 0 } },
  });
  const search = new URLSearchParams(path.split('?')[1] ?? '');
  client.setQueryData(facturaKeys.list(readInvoiceParams(search, role)), {
    items: [value],
    total: 1,
    page: 1,
    pageSize: 20,
    sumar: { totalEmise: 110.08, totalPlatite: 1234.5 },
  });
  client.setQueryData(facturaKeys.pending, []);
  client.setQueryData(facturaKeys.detail(5), value);
  const router = createMemoryRouter(
    [
      { path: '/facturi', element: <FacturiPage /> },
      { path: '/facturi/:id', element: <FacturaPage /> },
    ],
    { initialEntries: [path] },
  );
  const html = renderToStaticMarkup(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </MantineProvider>,
  );
  router.dispose();
  client.clear();
  return html;
}

describe('M9 — facturi pe roluri', () => {
  it('lista arată KPI-urile din sumar, coloanele și acțiunile pentru recepție', () => {
    const html = render('receptie', '/facturi');
    for (const text of [
      'Emise neîncasate',
      '110,08 lei',
      'Încasate',
      '1.234,50 lei',
      'VC-2026-000005',
      'Popescu Ion',
      'Dr. Ana Popescu',
      'Emisă',
      'Încasează',
      'PDF',
      'De emis',
    ])
      expect(html).toContain(text);
  });

  it('medicul vede lista fără „De emis” și fără încasare', () => {
    const html = render('medic', '/facturi');
    expect(html).toContain('VC-2026-000005');
    expect(html).toContain('PDF');
    expect(html).not.toContain('De emis');
    expect(html).not.toContain('Încasează');
  });

  it('BR-43: detaliul oferă încasarea (A R) și anularea doar adminului', () => {
    const admin = render('admin', '/facturi/5');
    for (const text of [
      'Factura VC-2026-000005',
      'Client',
      'Pacient',
      'Medic',
      'Consultație',
      'href="/consultatii/9"',
      'Meloxicam',
      '0,5',
      '20,15 lei',
      'Încasează',
      'Descarcă PDF',
      'Anulează factura',
    ])
      expect(admin).toContain(text);
    const receptie = render('receptie', '/facturi/5');
    expect(receptie).toContain('Încasează');
    expect(receptie).not.toContain('Anulează factura');
    const medic = render('medic', '/facturi/5');
    expect(medic).toContain('Descarcă PDF');
    expect(medic).not.toContain('Încasează');
    expect(medic).not.toContain('Anulează factura');
  });

  it('BR-43: factura plătită arată metoda și data plății; anulata arată motivul, fără acțiuni', () => {
    const paid = render('admin', '/facturi/5', {
      ...factura,
      status: 'platita',
      metodaPlata: 'transfer',
      dataPlatii: '2026-03-03T08:30:00Z',
    });
    expect(paid).toContain('Transfer bancar');
    expect(paid).toContain('03.03.2026 10:30');
    expect(paid).not.toContain('>Încasează<');
    expect(paid).toContain('Anulează factura');
    const cancelled = render('admin', '/facturi/5', {
      ...factura,
      status: 'anulata',
      motivAnulare: 'Date greșite',
    });
    expect(cancelled).toContain('Motiv: Date greșite');
    expect(cancelled).not.toContain('Anulează factura');
  });

  it('BR-44: factura anulată fără linii explică de ce lipsesc și păstrează totalul', () => {
    const html = render('admin', '/facturi/5', {
      ...factura,
      status: 'anulata',
      motivAnulare: 'Date greșite',
      linii: [],
    });
    expect(html).toContain(LINII_FACTURA_INDISPONIBILE);
    expect(html).toContain('110,08 lei');
  });
});
