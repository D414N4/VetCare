import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Rol } from '@vetcare/shared';
import { criticalStockParams } from '../../api/medicamente';
import { queryKeys } from '../../api/query-keys';
import {
  Component as MedicamentePage,
  readMedicamenteParams,
} from '../medicamente/MedicamentePage';
import { Component as ServiciiPage, readServiciiParams } from '../servicii/ServiciiPage';
import { Component as SpeciiPage } from '../administrare/SpeciiPage';
import { Component as MediciPage } from './MediciPage';
import { readCatalogParams } from './catalog';

const auth = vi.hoisted(() => ({ role: 'admin' as Rol }));
vi.mock('../../auth/useAuth', () => ({
  useAuth: () => ({ utilizator: { id: 1, rol: auth.role } }),
}));
function renderPage(Component: typeof MediciPage, role: Rol) {
  auth.role = role;
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: 0 } },
  });
  const page = { page: 1, pageSize: 20, total: 1 };
  const empty = new URLSearchParams();
  client.setQueryData(queryKeys.medici.list(readCatalogParams(empty, ['nume', 'specializare'])), {
    ...page,
    items: [
      {
        id: 1,
        nume: 'Pop',
        prenume: 'Ana',
        specializare: null,
        email: null,
        telefon: null,
        areCont: true,
        activ: true,
      },
    ],
  });
  client.setQueryData(queryKeys.servicii.list(readServiciiParams(empty)), {
    ...page,
    items: [
      {
        id: 1,
        denumire: 'Consultație',
        categorie: 'consultatie',
        pret: 1234.5,
        durataMin: 30,
        activ: true,
      },
    ],
  });
  client.setQueryData(queryKeys.medicamente.list(readMedicamenteParams(empty)), {
    ...page,
    items: [
      {
        id: 1,
        denumire: 'Vaccin rabic',
        forma: null,
        unitateMasura: 'doză',
        pretUnitar: 10,
        stocCurent: 1,
        stocMinim: 5,
        stareStoc: 'critic',
        activ: true,
        esteVaccin: true,
      },
    ],
  });
  client.setQueryData(queryKeys.medicamente.list(criticalStockParams), {
    ...page,
    total: 31,
    items: [],
  });
  client.setQueryData(queryKeys.specii.all, [{ id: 1, denumire: 'Câine', nrAnimale: 4 }]);
  const router = createMemoryRouter([{ path: '/', element: <Component /> }]);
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
describe('Acțiuni de catalog afișate în funcție de rol', () => {
  it.each(['receptie', 'medic'] as const)(
    '%s poate citi fără a modifica nomenclatoarele',
    (role) => {
      for (const Page of [MediciPage, ServiciiPage, MedicamentePage, SpeciiPage]) {
        const html = renderPage(Page, role);
        expect(html).not.toContain('Editează');
        expect(html).not.toContain('Dezactivează');
        expect(html).not.toContain('Reactivează');
        expect(html).not.toContain('Șterge');
        expect(html).not.toContain('Adaugă');
      }
    },
  );
  it('recepția are intrare în stoc, dar nu ajustare; medicul nu are niciuna', () => {
    const reception = renderPage(MedicamentePage, 'receptie');
    expect(reception).toContain('Intrare în stoc');
    expect(reception).not.toContain('Ajustare stoc');
    expect(renderPage(MedicamentePage, 'medic')).not.toContain('Intrare în stoc');
  });
  it('adminul poate edita toate cataloagele, ajusta stocul și dezactiva', () => {
    for (const Page of [MediciPage, ServiciiPage, MedicamentePage, SpeciiPage]) {
      expect(renderPage(Page, 'admin')).toContain('Editează');
    }
    const html = renderPage(MedicamentePage, 'admin');
    expect(html).toContain('Ajustare stoc');
    expect(html).toContain('Dezactivează');
  });
  it('BR-52: alerta folosește totalul global, chiar dacă lista are un singur rezultat', () => {
    expect(renderPage(MedicamentePage, 'medic')).toContain('31 medicamente sunt sub stocul minim.');
  });
  it('afișează prețul în lei cu două zecimale și specii fără paginare', () => {
    expect(renderPage(ServiciiPage, 'medic')).toContain('1.234,50 lei');
    const species = renderPage(SpeciiPage, 'admin');
    expect(species).toContain('animalele inactive');
    expect(species).not.toContain('mantine-Pagination');
  });
});
