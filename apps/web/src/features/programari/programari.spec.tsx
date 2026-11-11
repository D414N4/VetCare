import { MantineProvider, type DrawerProps, type ModalProps } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { CalendarOptions, EventSourceFunc } from '@fullcalendar/core';
import { FUS_ORAR, type AnimalDto, type ProgramareDto, type Rol } from '@vetcare/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../api/client';
import { queryKeys } from '../../api/query-keys';
import {
  calendarQuery,
  calendarSearch,
  programareKeys,
  slotsQuery,
  useSaveProgramare,
} from './api';
import { Component as ProgramariPage } from './ProgramariPage';
import { ProgramareDetailDrawer } from './ProgramareDetailDrawer';
import { BUSINESS_MESSAGE, programareUpdateBody } from './calendar';
import * as calendarHelpers from './calendar';
import {
  applyProgramareFormError,
  ProgramareFormModal,
  type ProgramarePrefill,
} from './ProgramareFormModal';
import { animalKeys } from '../animale/api';

const captured = vi.hoisted(() => ({
  role: 'admin' as Rol,
  medicId: 2 as number | null,
  calendar: null as CalendarOptions | null,
}));
vi.mock('../../auth/useAuth', () => ({
  useAuth: () => ({ utilizator: { id: 1, rol: captured.role, medicId: captured.medicId } }),
}));
vi.mock('@fullcalendar/react', () => ({
  default: (props: CalendarOptions) => {
    captured.calendar = props;
    return <div data-calendar-view={props.initialView}>Calendar integrat</div>;
  },
}));
vi.mock('@mantine/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@mantine/core')>()),
  Drawer: ({ children, title }: DrawerProps) => (
    <section aria-label={String(title)}>{children}</section>
  ),
  Modal: ({ children, opened }: ModalProps) => (opened ? <section>{children}</section> : null),
}));
const appointment: ProgramareDto = {
  id: 8,
  animalId: 3,
  animal: { id: 3, nume: 'Rex', specie: 'Câine' },
  proprietar: { id: 7, nume: 'Popescu', prenume: 'Ion', telefon: '0722123456' },
  medicId: 2,
  medic: { id: 2, nume: 'Ionescu', prenume: 'Ana' },
  dataOra: '2026-11-10T07:00:00.000Z',
  dataOraSfarsit: '2026-11-10T07:30:00.000Z',
  durataMin: 30,
  motiv: 'Control',
  status: 'programata',
  consultatieId: null,
  creatDe: { id: 1, numeComplet: 'Administrator' },
  creatLa: '2026-11-01T10:00:00.000Z',
};
const clients: QueryClient[] = [];
function createClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: Infinity } },
  });
  clients.push(client);
  return client;
}
function renderCalendar(role: Rol = 'admin', medicId: number | null = 2, activeIds = [2, 3]) {
  captured.role = role;
  captured.medicId = medicId;
  const client = createClient();
  client.setQueryData(
    queryKeys.options('medici', {}),
    activeIds.map((id) => ({
      id,
      eticheta: id === 2 ? 'Dr. Ana Ionescu' : 'Dr. Dan Popa',
    })),
  );
  const html = renderToStaticMarkup(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <ProgramariPage />
      </QueryClientProvider>
    </MantineProvider>,
  );
  return { client, html, options: captured.calendar! };
}
function loadEvents(options: CalendarOptions) {
  return new Promise<unknown[]>((resolve, reject) => {
    (options.events as EventSourceFunc)(
      {
        start: new Date('2026-11-08T22:00:00Z'),
        end: new Date('2026-11-15T22:00:00Z'),
        startStr: '2026-11-09T00:00:00+02:00',
        endStr: '2026-11-16T00:00:00+02:00',
        timeZone: FUS_ORAR,
      },
      resolve,
      reject,
    );
  });
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  clients.forEach((client) => client.clear());
  clients.length = 0;
});
describe('Calendar F5 integrat', () => {
  it.each([
    ['2026-01-12T22:00:00Z', '2026-01-13T22:00:00Z', '2026-01-13T07:00:00.000Z'],
    ['2026-07-13T21:00:00Z', '2026-07-14T21:00:00Z', '2026-07-14T06:00:00.000Z'],
  ])('toate ramurile allDay folosesc ora clinicii pentru %s', (midnight, nextMidnight, opening) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const convert = vi.spyOn(calendarHelpers, 'calendarSelectionStart');
    const { options } = renderCalendar();
    const date = new Date(midnight);
    const span = { start: date, end: new Date(nextMidnight), allDay: true };
    expect(
      options.selectAllow!(span as Parameters<NonNullable<typeof options.selectAllow>>[0], null),
    ).toBe(true);
    options.dateClick!({
      date,
      allDay: true,
    } as Parameters<NonNullable<typeof options.dateClick>>[0]);
    options.select!(span as Parameters<NonNullable<typeof options.select>>[0]);
    expect(convert).toHaveBeenCalledTimes(3);
    expect(convert).toHaveBeenNthCalledWith(1, date, true);
    expect(convert).toHaveBeenNthCalledWith(2, date, true);
    expect(convert).toHaveBeenNthCalledWith(3, date, true);
    for (const result of convert.mock.results) {
      expect((result.value as Date).toISOString()).toBe(opening);
    }
  });
  it('configurează FullCalendar real prin opțiunile exacte și filtrele active A/R', () => {
    const { html, options } = renderCalendar();
    expect(html).toContain('Programare nouă');
    expect(html).toContain('Dr. Ana Ionescu');
    expect(html).toContain('Arată anulate și neprezentări');
    expect(options).toMatchObject({
      initialView: 'timeGridWeek',
      firstDay: 1,
      hiddenDays: [0, 6],
      slotMinTime: '08:00',
      slotMaxTime: '18:00',
      slotDuration: '00:15',
      snapDuration: '00:15',
      selectConstraint: 'businessHours',
      eventConstraint: 'businessHours',
      selectable: true,
      editable: true,
      timeZone: FUS_ORAR,
      allDaySlot: false,
      nowIndicator: true,
      height: 'auto',
      businessHours: { daysOfWeek: [1, 2, 3, 4, 5], startTime: '09:00', endTime: '17:00' },
    });
    expect(options.plugins).toHaveLength(4);
    expect(options.plugins?.some((plugin) => !!plugin.namedTimeZonedImpl)).toBe(true);
  });
  it('citește intervalul inclusiv prin React Query; cererile echivalente sunt deduplicate/cache-uite', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: [appointment] });
    const { options } = renderCalendar();
    const [first, second] = await Promise.all([loadEvents(options), loadEvents(options)]);
    expect(first).toHaveLength(1);
    expect(second).toEqual(first);
    expect(get).toHaveBeenCalledTimes(1);
    const search = get.mock.calls[0][1]?.params as URLSearchParams;
    expect(search.get('de')).toBe('2026-11-09');
    expect(search.get('pana')).toBe('2026-11-15');
    expect(search.getAll('medicId')).toEqual([]);
    expect(search.getAll('status')).toEqual(['programata', 'efectuata']);
  });
  it('BR-06: încarcă istoricul nefiltrat chiar și fără medici activi', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: [appointment] });
    const { options } = renderCalendar('admin', null, []);
    expect(await loadEvents(options)).toHaveLength(1);
    expect((get.mock.calls[0][1]?.params as URLSearchParams).getAll('medicId')).toEqual([]);
  });
  it('medicul primește exclusiv programările proprii, fără filtre de medici sau editări', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: [appointment] });
    const { options, html } = renderCalendar('medic', 2);
    expect(html).not.toContain('Programare nouă');
    expect(html).not.toContain('Filtrează după medici');
    expect(options.selectable).toBe(false);
    expect(options.editable).toBe(false);
    await loadEvents(options);
    expect((get.mock.calls[0][1]?.params as URLSearchParams).getAll('medicId')).toEqual(['2']);
  });
  it('nu face cereri nefiltrate când contul medicului nu are medicId', async () => {
    const get = vi.spyOn(api, 'get');
    const { options, html } = renderCalendar('medic', null);
    expect(html).toContain('Contul nu are un medic asociat');
    expect(await loadEvents(options)).toEqual([]);
    expect(get).not.toHaveBeenCalled();
  });
  it('propagă eșecul încărcării către FullCalendar fără succes fictiv', async () => {
    const failure = new Error('Offline');
    vi.spyOn(api, 'get').mockRejectedValue(failure);
    const { options } = renderCalendar();
    await expect(loadEvents(options)).rejects.toBe(failure);
  });
  it('BR-10: click la 08:00 dă feedback explicit deși păstrează constrângerile businessHours', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-09T08:00:00Z'));
    const notification = vi.spyOn(notifications, 'show').mockReturnValue('error');
    const { options } = renderCalendar();
    options.dateClick!({
      date: new Date('2026-11-10T06:00:00Z'),
      allDay: false,
    } as Parameters<NonNullable<typeof options.dateClick>>[0]);
    expect(notification).toHaveBeenCalledWith({ color: 'red', message: BUSINESS_MESSAGE });
    expect(options.selectConstraint).toBe('businessHours');
    expect(options.eventConstraint).toBe('businessHours');
  });
  it('BR-16: mutarea unui status final face revert imediat fără PATCH', () => {
    const patch = vi.spyOn(api, 'patch');
    const revert = vi.fn();
    const { options } = renderCalendar();
    options.eventDrop!({
      event: {
        extendedProps: { appointment: { ...appointment, status: 'anulata' } },
        start: new Date(appointment.dataOra),
        end: new Date(appointment.dataOraSfarsit),
      },
      revert,
    } as unknown as Parameters<NonNullable<typeof options.eventDrop>>[0]);
    expect(revert).toHaveBeenCalledOnce();
    expect(patch).not.toHaveBeenCalled();
  });
});
describe('API frontend și invalidări', () => {
  it('BR-13: formularul reîncarcă sloturile la 409, golește ora și notifică exact mesajul API', () => {
    const form = { setFieldValue: vi.fn(), setErrors: vi.fn() };
    const reloadSlots = vi.fn();
    const notification = vi.spyOn(notifications, 'show').mockReturnValue('error');
    const message = 'Medicul are deja o programare în intervalul ales.';
    applyProgramareFormError(
      form,
      { isAxiosError: true, response: { status: 409, data: { message } } },
      reloadSlots,
    );
    expect(form.setFieldValue).toHaveBeenCalledWith('dataOra', null);
    expect(reloadSlots).toHaveBeenCalledOnce();
    expect(notification).toHaveBeenCalledWith({ color: 'red', title: 'Eroare', message });
    expect(form.setErrors).not.toHaveBeenCalled();
  });
  it('păstrează erorile de validare pe câmpuri fără reîncărcări inutile de sloturi', () => {
    const form = { setFieldValue: vi.fn(), setErrors: vi.fn() };
    const reloadSlots = vi.fn();
    vi.spyOn(notifications, 'show').mockReturnValue('error');
    const errors = { motiv: 'Motivul trebuie să aibă între 3 și 255 de caractere.' };
    applyProgramareFormError(
      form,
      {
        isAxiosError: true,
        response: { status: 400, data: { message: 'Datele trimise nu sunt valide.', errors } },
      },
      reloadSlots,
    );
    expect(form.setErrors).toHaveBeenCalledWith(errors);
    expect(form.setFieldValue).not.toHaveBeenCalled();
    expect(reloadSlots).not.toHaveBeenCalled();
  });
  function getMutation() {
    const client = createClient();
    let mutation!: ReturnType<typeof useSaveProgramare>;
    function Probe() {
      mutation = useSaveProgramare();
      return null;
    }
    renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    );
    return { client, mutation };
  }
  it('serializează filtrele repetabile și folosește exclusiv endpoint-ul de intervale specificat', async () => {
    expect(
      calendarSearch({
        de: '2026-11-01',
        pana: '2026-11-30',
        medicId: [2, 3],
        status: ['anulata', 'neprezentat'],
      }).toString(),
    ).toBe('de=2026-11-01&pana=2026-11-30&medicId=2&medicId=3&status=anulata&status=neprezentat');
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: [] });
    const params = { medicId: 2, data: '2026-11-10', durataMin: 30 };
    await slotsQuery(params).queryFn();
    expect(get).toHaveBeenCalledWith('/programari/intervale-libere', { params });
    expect(slotsQuery({ ...params, medicId: null }).enabled).toBe(false);
    expect(slotsQuery({ ...params, data: null }).enabled).toBe(false);
    expect(calendarQuery({ de: '2026-11-01', pana: '2026-11-30', status: [] }).queryKey[0]).toBe(
      'programari',
    );
  });
  it('creează, modifică, anulează și marchează neprezentat pe rutele contractuale', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: appointment });
    const patch = vi.spyOn(api, 'patch').mockResolvedValue({ data: appointment });
    const { client, mutation } = getMutation();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const body = {
      animalId: 3,
      medicId: 2,
      dataOra: appointment.dataOra,
      durataMin: 30,
      motiv: 'Control',
    };
    await mutation.mutateAsync({ body });
    expect(post).toHaveBeenCalledWith('/programari', body);
    await mutation.mutateAsync({ id: 8, body: { dataOra: appointment.dataOra, durataMin: 45 } });
    expect(patch).toHaveBeenCalledWith('/programari/8', {
      dataOra: appointment.dataOra,
      durataMin: 45,
    });
    await mutation.mutateAsync({
      id: 8,
      body: programareUpdateBody(appointment, {
        medicId: 2,
        data: '2026-11-10',
        dataOra: appointment.dataOra,
        durataMin: '30',
        motiv: 'Motiv istoric',
      }),
    });
    expect(patch).toHaveBeenLastCalledWith('/programari/8', { motiv: 'Motiv istoric' });
    await mutation.mutateAsync({ id: 8, action: 'anuleaza' });
    await mutation.mutateAsync({ id: 8, action: 'neprezentat' });
    expect(post).toHaveBeenCalledWith('/programari/8/anuleaza');
    expect(post).toHaveBeenCalledWith('/programari/8/neprezentat');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['programari'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['rapoarte'] });
    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: ['consultatii'] });
  });
  it('BR-13: conflictul 409 este propagat fără invalidare sau succes fals', async () => {
    const error = {
      isAxiosError: true,
      response: {
        status: 409,
        data: { message: 'Medicul are deja o programare în intervalul ales.' },
      },
    };
    vi.spyOn(api, 'patch').mockRejectedValue(error);
    const { client, mutation } = getMutation();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    await expect(
      mutation.mutateAsync({ id: 8, body: { dataOra: appointment.dataOra } }),
    ).rejects.toBe(error);
    expect(invalidate).not.toHaveBeenCalled();
  });
});
describe('Drawer: date reale, linkuri, status și acțiunile consultației', () => {
  function renderDrawer(role: Rol, overrides: Partial<ProgramareDto> = {}) {
    captured.role = role;
    captured.medicId = 2;
    const client = createClient();
    client.setQueryData(programareKeys.detail(8), { ...appointment, ...overrides });
    const router = createMemoryRouter([
      {
        path: '/',
        element: (
          <ProgramareDetailDrawer
            id={8}
            onClose={() => undefined}
            onEdit={() => undefined}
            onChanged={() => undefined}
          />
        ),
      },
    ]);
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
  it('afișează toate câmpurile, pacientul, proprietarul și telefonul', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-10T08:00:00Z'));
    const html = renderDrawer('admin');
    for (const text of [
      'Rex',
      'Câine',
      'Popescu',
      'Ion',
      'Ana',
      'Ionescu',
      'Control',
      'Administrator',
      'Creat la',
      'Marchează neprezentat',
      'Începe consultația',
    ])
      expect(html).toContain(text);
    expect(html).toContain('href="/animale/3"');
    expect(html).toContain('href="/proprietari/7"');
    expect(html).toContain('href="tel:0722123456"');
    expect(html).not.toMatch(
      /<button[^>]*disabled[^>]*>(?:(?!<\/button>)[\s\S])*?Începe consultația/,
    );
    expect(html).not.toContain('disponibile în F6');
  });
  it('programarea efectuată are link „Deschide consultația” spre consultația ei', () => {
    const html = renderDrawer('receptie', { status: 'efectuata', consultatieId: 41 });
    expect(html).toContain('href="/consultatii/41"');
    expect(html).toContain('Deschide consultația');
    expect(html).not.toContain('Începe consultația');
  });

  describe('Formularul comun F5: creare și editare', () => {
    const animal: AnimalDto = {
      id: 3,
      nume: 'Rex',
      specieId: 1,
      specie: 'Câine',
      rasa: null,
      sex: 'M',
      dataNasterii: null,
      culoare: null,
      microcip: null,
      sterilizat: false,
      activ: true,
      observatii: null,
      proprietarId: 7,
      proprietar: appointment.proprietar,
      creatLa: appointment.creatLa,
    };
    function renderForm({
      editing,
      prefill,
      animalOverride,
      activeDoctors = [2],
    }: {
      editing?: ProgramareDto;
      prefill?: ProgramarePrefill;
      animalOverride?: Partial<AnimalDto>;
      activeDoctors?: number[];
    } = {}) {
      captured.role = 'admin';
      const client = createClient();
      client.setQueryData(animalKeys.detail(3), { ...animal, ...animalOverride });
      client.setQueryData(
        queryKeys.options('medici', {}),
        activeDoctors.map((id) => ({ id, eticheta: 'Dr. Ana Ionescu' })),
      );
      const duration = editing?.durataMin ?? prefill?.duration ?? 30;
      client.setQueryData(
        programareKeys.slots({ medicId: 2, data: '2026-11-10', durataMin: duration }),
        [],
      );
      const router = createMemoryRouter([
        {
          path: '/',
          element: (
            <ProgramareFormModal
              appointment={editing}
              prefill={prefill}
              onClose={() => undefined}
            />
          ),
        },
      ]);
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
    it('precompletează selecția din calendar și animalul din F4, cu etichete și toate câmpurile', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-11-10T06:00:00Z'));
      const html = renderForm({
        prefill: { animal, start: new Date(appointment.dataOra), duration: 30, medicId: 2 },
      });
      for (const label of ['Animal', 'Medic', 'Data', 'Durată', 'Ora', 'Motiv'])
        expect(html).toContain(label);
      expect(html).toMatch(/<input(?=[^>]*type="hidden")(?=[^>]*value="3")[^>]*>/);
      expect(html).toContain('Dr. Ana Ionescu');
      expect(html).toContain('10.11.2026');
      expect(html).toContain('30 min');
      expect(html).toContain('Medicul nu are intervale libere în această zi.');
    });
    it('include slotul curent în editare și blochează schimbarea animalului', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-11-10T06:00:00Z'));
      const html = renderForm({ editing: appointment });
      expect(html).toContain('value="09:00"');
      expect(html).toContain('value="Control"');
      expect(html).not.toContain('Medicul nu are intervale libere în această zi.');
      const animalInputId = html.match(/<label[^>]*for="([^"]+)"[^>]*>Animal/)?.[1];
      expect(animalInputId).toBeDefined();
      const animalInput = html.match(new RegExp(`<input[^>]*id="${animalInputId}"[^>]*>`))?.[0];
      expect(animalInput).toContain('disabled');
      expect(html).toMatch(/<input(?=[^>]*type="hidden")(?=[^>]*value="3")[^>]*>/);
    });
    it('BR-11: păstrează o durată validă de 75 min rezultată din resize, fără a extinde opțiunile noi', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-11-10T06:00:00Z'));
      const html = renderForm({
        editing: {
          ...appointment,
          durataMin: 75,
          dataOraSfarsit: '2026-11-10T08:15:00Z',
        },
      });
      expect(html).toContain('75 min (durata curentă)');
      expect(html).toContain('value="09:00"');
    });
    it.each([
      { animalOverride: { activ: false } },
      { activeDoctors: [] },
      { prefill: { animal, medicId: 2, ownerActive: false } },
    ])(
      'BR-12/BR-14: păstrează referințele inactive neschimbate pentru editarea motivului %j',
      (overrides) => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-11-10T06:00:00Z'));
        const html = renderForm({
          editing: appointment,
          ...overrides,
        });
        expect(html).not.toContain('Animalul sau medicul selectat este inactiv.');
        expect(html).toMatch(/<button(?![^>]*disabled)[^>]*>(?:(?!<\/button>)[\s\S])*?Salvează/);
      },
    );
    it('BR-12: editarea motivului pe o programare trecută nu cere sloturi viitoare', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-11-11T08:00:00Z'));
      const get = vi.spyOn(api, 'get');
      const html = renderForm({
        editing: appointment,
        activeDoctors: [],
        animalOverride: { activ: false },
      });
      expect(html).toContain('value="09:00"');
      expect(html).toContain('10.11.2026');
      expect(html).toMatch(/<button(?![^>]*disabled)[^>]*>(?:(?!<\/button>)[\s\S])*?Salvează/);
      expect(html).not.toContain('Se încarcă intervalele libere');
      expect(get).not.toHaveBeenCalled();
    });
    it('BR-12: nici pentru începutul trecut din ziua curentă nu cere intervale libere', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-11-10T08:00:00Z'));
      const html = renderForm({ editing: appointment });
      expect(html).toContain('value="09:00"');
      expect(html).toContain('Alege o oră viitoare');
      expect(html).toMatch(/<button(?![^>]*disabled)[^>]*>(?:(?!<\/button>)[\s\S])*?Salvează/);
      const client = clients.at(-1)!;
      const query = client.getQueryCache().find({
        queryKey: programareKeys.slots({ medicId: 2, data: '2026-11-10', durataMin: 30 }),
        exact: true,
      });
      expect(query?.options).toMatchObject({ enabled: false });
    });
    it('BR-13: citește celelalte programări prin GET /programari pe zi și medic, fără excludeId', async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-11-10T06:00:00Z'));
      const get = vi.spyOn(api, 'get').mockResolvedValue({ data: [appointment] });
      renderForm({ editing: appointment });
      const client = clients.at(-1)!;
      const query = client.getQueryCache().find({
        queryKey: programareKeys.calendar({
          de: '2026-11-10',
          pana: '2026-11-10',
          medicId: [2],
          status: ['programata', 'efectuata'],
        }),
        exact: true,
      });
      expect(query?.options).toMatchObject({ enabled: true });
      await query?.fetch();
      expect(get).toHaveBeenCalledWith('/programari', {
        params: new URLSearchParams(
          'de=2026-11-10&pana=2026-11-10&medicId=2&status=programata&status=efectuata',
        ),
      });
    });
    it('BR-14: crearea cu referințe inactive rămâne blocată', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-11-10T06:00:00Z'));
      const html = renderForm({ prefill: { animal, medicId: 2 }, activeDoctors: [] });
      expect(html).toContain('Animalul sau medicul selectat este inactiv.');
      expect(html).toMatch(/<button[^>]*disabled[^>]*>(?:(?!<\/button>)[\s\S])*?Salvează/);
    });
  });
  it('BR-15: nu permite neprezentat înainte de început; recepția nu începe consultații', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-10T06:00:00Z'));
    const html = renderDrawer('receptie');
    expect(html).toContain('Anulează programarea');
    expect(html).not.toContain('Marchează neprezentat');
    expect(html).not.toContain('Începe consultația');
  });
  it('BR-16: statusurile finale nu permit editări, iar medicul nu schimbă statusuri', () => {
    const html = renderDrawer('admin', { status: 'efectuata', consultatieId: 99 });
    expect(html).not.toContain('Editează');
    expect(html).not.toContain('Anulează programarea');
    expect(html).toContain('href="/consultatii/99"');
    expect(renderDrawer('medic')).not.toContain('Anulează programarea');
  });
});
