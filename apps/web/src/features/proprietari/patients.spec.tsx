import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AnimalDto, FisaPacientDto, ProprietarDetaliuDto, Rol } from '@vetcare/shared';
import { api } from '../../api/client';
import { applyFormErrors } from '../../utils/errors';
import { notifications } from '@mantine/notifications';
import { Component as ProprietariPage } from './ProprietariPage';
import { Component as ProprietarDetailPage } from './ProprietarDetailPage';
import { Component as AnimalePage } from '../animale/AnimalePage';
import { Component as AnimalDetailPage } from '../animale/AnimalDetailPage';
import { animalKeys, readAnimaleParams, useDeleteAnimal, useSaveAnimal } from '../animale/api';
import { facturaKeys } from '../facturi/api';
import { raportKeys } from '../rapoarte/api';
import {
  invalidatePatients,
  ownerKeys,
  readProprietariParams,
  useDeleteProprietar,
  useSaveProprietar,
} from './api';

const auth = vi.hoisted(() => ({ role: 'admin' as Rol }));
vi.mock('../../auth/useAuth', () => ({
  useAuth: () => ({ utilizator: { id: 1, rol: auth.role } }),
}));
const owner: ProprietarDetaliuDto = {
  id: 7,
  nume: 'Popescu',
  prenume: 'Ion',
  telefon: '0722123456',
  email: 'ion@exemplu.ro',
  adresa: 'Strada Clinicii',
  observatii: 'Contact preferat telefonic',
  activ: true,
  creatLa: '2026-01-01T10:00:00Z',
  nrAnimale: 2,
  animale: [],
};
const animal: AnimalDto = {
  id: 3,
  nume: 'Rex',
  specieId: 1,
  specie: 'Câine',
  rasa: 'Labrador',
  sex: 'M',
  dataNasterii: '2020-03-29',
  culoare: 'Negru',
  microcip: '123456789012345',
  sterilizat: true,
  activ: true,
  observatii: 'Alergie cunoscută',
  proprietarId: 7,
  proprietar: owner,
  creatLa: '2026-01-01T10:00:00Z',
};
const inactive: AnimalDto = { ...animal, id: 4, nume: 'Mia', sex: 'F', activ: false };
function createClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: 0 } },
  });
}
function renderPage(
  Page: typeof ProprietariPage,
  role: Rol,
  path = '/',
  ownerOverride: Partial<ProprietarDetaliuDto> = {},
) {
  auth.role = role;
  const client = createClient();
  const empty = new URLSearchParams();
  const currentOwner = { ...owner, animale: [animal, inactive], ...ownerOverride };
  client.setQueryData(ownerKeys.list(readProprietariParams(empty)), {
    items: [currentOwner],
    total: 1,
    page: 1,
    pageSize: 20,
  });
  client.setQueryData(animalKeys.list(readAnimaleParams(empty)), {
    items: [animal],
    total: 1,
    page: 1,
    pageSize: 20,
  });
  client.setQueryData(ownerKeys.detail(7), currentOwner);
  client.setQueryData(animalKeys.detail(3), animal);
  client.setQueryData(raportKeys.fisa(3), {
    animal,
    proprietar: currentOwner,
    sumar: {
      nrConsultatii: 0,
      ultimaConsultatie: null,
      ultimaGreutateKg: null,
      urmatorulRapel: null,
      nrProgramariViitoare: 0,
    },
    consultatii: [],
    vaccinari: [],
    evolutieGreutate: [],
    programariViitoare: [],
  } satisfies FisaPacientDto);
  client.setQueryData(facturaKeys.list({ proprietarId: 7, pageSize: 5 }), {
    items: [
      {
        id: 11,
        numar: 'VC-2026-000011',
        dataEmiterii: '2026-03-02T10:00:00Z',
        total: 1234.5,
        status: 'platita',
      },
    ],
    total: 1,
    page: 1,
    pageSize: 5,
    sumar: { totalEmise: 0, totalPlatite: 1234.5 },
  });
  const router = createMemoryRouter([{ path, element: <Page /> }], {
    initialEntries: [path.replace(':id', path.startsWith('/proprietari') ? '7' : '3')],
  });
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
afterEach(() => vi.restoreAllMocks());
describe('Pagini F4 și roluri', () => {
  it.each(['admin', 'receptie'] as const)('%s poate crea și edita proprietari/animale', (role) => {
    expect(renderPage(ProprietariPage, role)).toContain('Adaugă proprietar');
    expect(renderPage(ProprietariPage, role)).toContain('Editează');
    expect(renderPage(AnimalePage, role)).toContain('Adaugă animal');
    expect(renderPage(AnimalePage, role)).toContain('Dezactivează');
  });
  it('medicul poate citi listele și detaliile, fără acțiuni de scriere', () => {
    for (const [Page, path] of [
      [ProprietariPage, '/'],
      [AnimalePage, '/'],
      [ProprietarDetailPage, '/proprietari/:id'],
      [AnimalDetailPage, '/animale/:id'],
    ] as const) {
      // BRIEF §6: medicul poate adăuga vaccinări externe din fișa pacientului (R1).
      const html = renderPage(Page, 'medic', path).replaceAll('Adaugă vaccinare externă', '');
      for (const action of [
        'Editează',
        'Dezactivează',
        'Reactivează',
        'Șterge',
        'Adaugă',
        'Programare nouă',
      ]) {
        expect(html).not.toContain(action);
      }
    }
  });
  it('BR-04: nu oferă ștergerea proprietarului care are animale', () => {
    expect(renderPage(ProprietariPage, 'admin')).not.toContain('Șterge');
    expect(renderPage(ProprietariPage, 'admin', '/', { nrAnimale: 0 })).toContain('Șterge');
    expect(renderPage(AnimalePage, 'admin')).toContain('Șterge (fără istoric)');
  });
  it('BR-06: proprietarul inactiv rămâne vizibil, fără a permite crearea unui animal nou', () => {
    const html = renderPage(ProprietarDetailPage, 'receptie', '/proprietari/:id', {
      activ: false,
    });
    expect(html).toContain('Popescu Ion');
    expect(html).toContain('Reactivați-l înainte de a adăuga animale.');
    expect(html).toMatch(/<button[^>]*disabled[^>]*>[\s\S]*?Adaugă animal/);
  });
  it('BR-06: detaliul include toate animalele inactive și păstrează etichetele curente', () => {
    const html = renderPage(ProprietarDetailPage, 'admin', '/proprietari/:id');
    for (const text of [
      'Popescu Ion',
      '0722 123 456',
      'ion@exemplu.ro',
      'Strada Clinicii',
      'Contact preferat telefonic',
      'Rex',
      'Mia',
      'Inactiv',
      'Câine',
      'Labrador',
    ]) {
      expect(html).toContain(text);
    }
    expect(html).toContain('Facturi recente');
    expect(html).toContain('VC-2026-000011');
    expect(html).toContain('href="/facturi/11"');
    expect(html).toContain('1.234,50 lei');
    expect(html).toContain('Plătită');
  });
  it('afișează fișa R1 din raport, fără placeholder-e și fără cereri suplimentare', () => {
    const get = vi.spyOn(api, 'get');
    const html = renderPage(AnimalDetailPage, 'admin', '/animale/:id');
    for (const text of [
      'Rex',
      'Câine',
      'Labrador',
      'Mascul',
      'Sterilizat',
      'Da',
      '123456789012345',
      'Popescu Ion',
      '0722 123 456',
      'Alergie cunoscută',
      '29.03.2020',
      'Istoric medical (0)',
      'Vaccinări (0)',
      'Greutate',
      'Programări (0)',
      'Nu există consultații.',
    ]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain('disponibilă în F8');
    expect(html).not.toContain('Inactiv');
    expect(get).not.toHaveBeenCalled();
    const ownerHtml = renderPage(ProprietarDetailPage, 'admin', '/proprietari/:id');
    expect(ownerHtml).not.toContain('Disponibilă în F5');
    expect(ownerHtml).toMatch(
      /<button(?![^>]*disabled)[^>]*>(?:(?!<\/button>)[\s\S])*?Programare nouă/,
    );
    expect(ownerHtml).toMatch(/<button[^>]*disabled[^>]*>[\s\S]*?Programare nouă/);
    expect(get).not.toHaveBeenCalled();
  });
});

function captureMutation<T>(client: QueryClient, useHook: () => T): T {
  let result: T | undefined;
  function Capture() {
    result = useHook();
    return null;
  }
  renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <Capture />
    </QueryClientProvider>,
  );
  if (!result) throw new Error('Hook indisponibil.');
  return result;
}
describe('Cereri și invalidări F4', () => {
  it('invalidează proprietari, animale și rapoarte inclusiv opțiuni/detalii, dar nu stocul', async () => {
    const client = createClient();
    const keys = [
      ownerKeys.detail(7),
      ['proprietari', 'optiuni', { search: 'pop' }],
      animalKeys.detail(3),
      ['rapoarte', 'specii'],
      ['medicamente'],
    ];
    for (const key of keys) client.setQueryData(key, {});
    await invalidatePatients(client);
    for (const key of keys.slice(0, -1))
      expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    expect(client.getQueryState(['medicamente'])?.isInvalidated).toBe(false);
    client.clear();
  });
  it('salvează pe rutele existente și șterge proprietarul prin DELETE', async () => {
    const client = createClient();
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: owner });
    const patch = vi.spyOn(api, 'patch').mockResolvedValue({ data: animal });
    const remove = vi.spyOn(api, 'delete').mockResolvedValue({ data: undefined });
    const saveOwner = captureMutation(client, useSaveProprietar);
    const body = {
      nume: 'Popescu',
      prenume: 'Ion',
      telefon: '0722123456',
      email: null,
      adresa: null,
      observatii: null,
    };
    await saveOwner.mutateAsync({ body });
    expect(post).toHaveBeenCalledWith('/proprietari', body);
    const saveAnimal = captureMutation(client, useSaveAnimal);
    await saveAnimal.mutateAsync({ id: 3, body: { activ: false } });
    expect(patch).toHaveBeenCalledWith('/animale/3', { activ: false });
    await captureMutation(client, useDeleteProprietar).mutateAsync(7);
    expect(remove).toHaveBeenCalledWith('/proprietari/7');
    client.clear();
  });
  it('BR-02: conflictul de unicitate 409 este notificat cu mesajul API', () => {
    const show = vi.spyOn(notifications, 'show').mockReturnValue('error');
    const message = 'Există deja un animal cu acest microcip.';
    const setErrors = vi.fn();
    applyFormErrors(
      { setErrors },
      { isAxiosError: true, response: { status: 409, data: { message } } },
    );
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ color: 'red', message }));
    expect(setErrors).not.toHaveBeenCalled();
  });
  it('BR-04: păstrează refuzul 409 la ștergerea unui animal cu istoric, fără invalidare sau succes fals', async () => {
    const client = createClient();
    const error = {
      isAxiosError: true,
      response: {
        status: 409,
        data: {
          message:
            'Înregistrarea este folosită în alte evidențe și nu poate fi ștearsă. O puteți dezactiva.',
        },
      },
    };
    vi.spyOn(api, 'delete').mockRejectedValue(error);
    client.setQueryData(animalKeys.detail(3), animal);
    await expect(captureMutation(client, useDeleteAnimal).mutateAsync(3)).rejects.toBe(error);
    expect(client.getQueryState(animalKeys.detail(3))?.isInvalidated).toBe(false);
    client.clear();
  });
});
