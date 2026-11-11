import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { Rol, TabloDeBordDto } from '@vetcare/shared';
import { dashboardKey } from './api';
import { dashboardAccess, dashboardLinks, greeting, monthVariation } from './common';
import { Component as DashboardPage } from './DashboardPage';

const auth = vi.hoisted(() => ({ role: 'admin' as Rol }));
vi.mock('../../auth/useAuth', () => ({
  useAuth: () => ({
    utilizator: { id: 1, rol: auth.role, medicId: 1, numeComplet: 'Ana Popescu' },
  }),
}));

function data(rol: Rol): TabloDeBordDto {
  const admin = rol === 'admin';
  return {
    rol,
    indicatori: {
      programariAzi: 5,
      programariRamaseAzi: 2,
      consultatiiDeschise: 1,
      rapeluri7Zile: 4,
      medicamenteCritice: 3,
      facturiNeplatite: 6,
      totalNeplatit: 1234.5,
      incasariLunaCurenta: admin ? 2000 : null,
      incasariLunaAnterioara: admin ? 1000 : null,
      consultatiiDeFacturat: 7,
    },
    programariAzi: [
      {
        id: 11,
        animalId: 3,
        animal: { id: 3, nume: 'Rex', specie: 'Câine' },
        proprietar: { id: 7, nume: 'Ionescu', prenume: 'Maria', telefon: '0722123456' },
        medicId: 1,
        medic: { id: 1, nume: 'Popescu', prenume: 'Ana' },
        dataOra: '2026-03-02T08:30:00Z',
        dataOraSfarsit: '2026-03-02T09:00:00Z',
        durataMin: 30,
        motiv: 'Control anual',
        status: 'programata',
        consultatieId: null,
        creatDe: null,
        creatLa: '2026-03-01T08:00:00Z',
      },
    ],
    consultatiiDeschise:
      rol === 'receptie'
        ? []
        : [
            {
              id: 21,
              dataOra: '2026-03-02T07:00:00Z',
              programareId: null,
              animal: { id: 4, nume: 'Miti', specie: 'Pisică' },
              proprietar: { id: 8, nume: 'Pop', prenume: 'Dan', telefon: '0733123456' },
              medic: { id: 1, nume: 'Popescu', prenume: 'Ana' },
              diagnostic: null,
              inchisa: false,
              facturaActiva: null,
            },
          ],
    incasariUltimele6Luni: admin ? [{ luna: '2026-03', total: 2000 }] : null,
  };
}

function render(role: Rol) {
  auth.role = role;
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: 0 } },
  });
  client.setQueryData(dashboardKey, data(role));
  const router = createMemoryRouter([{ path: '/', element: <DashboardPage /> }], {
    initialEntries: ['/'],
  });
  const html = renderToStaticMarkup(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </MantineProvider>,
  );
  router.dispose();
  return html;
}

describe('tabloul de bord — logică', () => {
  it('alege salutul după ora din clinică', () => {
    expect(greeting(8)).toBe('Bună dimineața');
    expect(greeting(12)).toBe('Bună ziua');
    expect(greeting(18)).toBe('Bună seara');
  });

  it('calculează variația încasărilor față de luna trecută', () => {
    expect(monthVariation(1500, 1000)).toEqual({
      value: '+50% față de luna trecută',
      positive: true,
    });
    expect(monthVariation(500, 1000)?.positive).toBe(false);
    expect(monthVariation(500, 0)).toBeNull();
  });

  it('afișează elementele pe roluri conform RAPOARTE §7', () => {
    expect(dashboardAccess('receptie')).toEqual({
      billing: true,
      revenue: false,
      openConsultations: false,
      bookingActions: true,
      emergency: false,
    });
    expect(dashboardAccess('medic')).toEqual({
      billing: false,
      revenue: false,
      openConsultations: true,
      bookingActions: false,
      emergency: true,
    });
    expect(Object.values(dashboardAccess('admin')).every(Boolean)).toBe(true);
  });
});

describe('tabloul de bord — ecran', () => {
  it('recepția vede programările de azi, rapelurile și facturarea, fără încasări', () => {
    const html = render('receptie');
    expect(html).toContain('Ana Popescu');
    expect(html).toContain('Programări azi');
    expect(html).toContain('2 / 5');
    expect(html).toContain('Rex');
    expect(html).toContain('Control anual');
    expect(html).toContain('Rapeluri în 7 zile');
    expect(html).toContain(`href="${dashboardLinks.rapeluri}"`);
    expect(html).toContain('Facturi neplătite');
    expect(html).toContain('Programare nouă');
    expect(html).toContain('Proprietar nou');
    expect(html).not.toContain('Încasări luna curentă');
    expect(html).not.toContain('Consultație de urgență');
    expect(html).not.toContain('Consultații deschise');
  });

  it('medicul vede consultațiile lui deschise și urgența, fără facturare', () => {
    const html = render('medic');
    expect(html).toContain('Programările mele azi');
    expect(html).toContain('Consultațiile mele deschise');
    expect(html).toContain('Miti');
    expect(html).toContain('Consultație de urgență');
    expect(html).not.toContain('Facturi neplătite');
    expect(html).not.toContain('Programare nouă');
  });

  it('adminul vede încasările cu variația și graficul', () => {
    const html = render('admin');
    expect(html).toContain('Încasări luna curentă');
    expect(html).toContain('+100% față de luna trecută');
    expect(html).toContain('Încasări în ultimele 6 luni');
    expect(html).toContain('Consultații deschise');
  });
});
