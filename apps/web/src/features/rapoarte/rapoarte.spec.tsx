import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  FisaPacientDto,
  IncasariDto,
  OcupareDto,
  RapelDto,
  RapeluriDto,
  Rol,
  SpeciiRaportDto,
  StocRaportDto,
} from '@vetcare/shared';
import { api } from '../../api/client';
import { navigation } from '../../components/navigation';
import { buildCsv, exportCsv } from '../../utils/csv';
import { clinicDate } from '../../utils/dates';
import { filenameFromDisposition } from '../../utils/download';
import {
  Component as AnimalDetailPage,
  daysSince,
  FISA_TABS,
  INACTIVE_PATIENT,
  nextRapelColor,
  prescriptionText,
  readFisaTab,
} from '../animale/AnimalDetailPage';
import { rapelStatus } from '../vaccinari/common';
import {
  downloadFisaPdf,
  fisaPdfFilename,
  ocupareSearch,
  periodSearch,
  rapeluriSearch,
  raportKeys,
  stocSearch,
} from './api';
import {
  CHART_COLORS,
  formatPct,
  incasariPresets,
  isDay,
  occupancyColor,
  ocuparePresets,
  periodVariation,
  RAPEL_ORIZONTURI,
  rapelBuckets,
  rapelDateColor,
  readPeriod,
  readPositiveInt,
  speciiPresets,
  stocPresets,
} from './common';
import {
  Component as IncasariPage,
  incasariCategoriiCsv,
  incasariLuniCsv,
  incasariMediciCsv,
} from './IncasariPage';
import {
  Component as OcuparePage,
  ocupareCsvColumns,
  readOcupareParams,
  weekdaySeries,
  weeklySeries,
} from './OcuparePage';
import { Component as RapeluriPage, rapeluriCsvColumns, readRapeluriParams } from './RapeluriPage';
import { numberTick, periodFilterChange } from './ReportParts';
import {
  Component as StatisticiSpeciiPage,
  speciiCsvColumns,
  topServiciiPeSpecii,
} from './StatisticiSpeciiPage';
import {
  Component as StocPage,
  formatAcoperire,
  necesarComanda,
  necesarCsvColumns,
  readStocParams,
  stocCsvColumns,
  topConsum,
} from './StocPage';

const auth = vi.hoisted(() => ({ role: 'admin' as Rol }));
vi.mock('../../auth/useAuth', () => ({
  useAuth: () => ({
    utilizator: { id: 1, rol: auth.role, medicId: 1, numeComplet: 'Ana Popescu' },
  }),
}));

const TODAY = '2026-11-11';
const today = () => clinicDate(TODAY);
const search = (value = '') => new URLSearchParams(value);

const decode = (value: string) =>
  value
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&amp;', '&');
/** Textul vizibil, cu „|” între elemente: „Total încasat|9.324,50 lei”. */
const text = (html: string) =>
  decode(html.replace(/<style[^>]*>[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, '|')).replace(
    /\s*\|[\s|]*/g,
    '|',
  );
const cell = (html: string) =>
  decode(html.replace(/<[^>]*>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
const tableRows = (html: string) =>
  [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(([, row]) =>
    [...row.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map(([, content]) => cell(content)),
  );
const buttons = (html: string) =>
  [...html.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].map(([, attrs, content]) => ({
    label: cell(content),
    disabled: /\sdisabled(?:=""|\s|$)/.test(attrs),
    tab: attrs.includes('role="tab"'),
  }));
const labels = (html: string) => buttons(html).map((item) => item.label);
const button = (html: string, label: string) => buttons(html).find((item) => item.label === label);
const count = (html: string, value: string) => html.split(value).length - 1;
const csvLines = (csv: string) => csv.replace(/^\uFEFF/, '').split('\r\n');
/** Culoarea valorii unui KpiCard („red”, „orange”…), găsit după titlu. */
const kpiColor = (html: string, title: string) => {
  const start = html.indexOf(`>${title}</p>`);
  const value = start < 0 ? undefined : /<p\b[^>]*>/.exec(html.slice(start + title.length + 5));
  return value?.[0].match(/color:var\(--mantine-color-([a-z]+)-/)?.[1];
};
/** Culoarea barei `Progress` cu eticheta dată. */
const progressColor = (html: string, label: string) =>
  new RegExp(`<div[^>]*aria-label="${label}"[^>]*>`)
    .exec(html)?.[0]
    .match(/--progress-section-color:var\(--mantine-color-([a-z]+)-/)?.[1];

function renderPage(
  Page: ComponentType,
  url: string,
  role: Rol,
  seed: (client: QueryClient) => void,
  path = url.split('?')[0],
) {
  auth.role = role;
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: 0 } },
  });
  seed(client);
  const router = createMemoryRouter([{ path, element: <Page /> }], { initialEntries: [url] });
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

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Rapoarte F8 — parametri URL și cereri', () => {
  it('acceptă doar zile calendaristice reale și întregi pozitivi din URL', () => {
    expect(isDay('2028-02-29')).toBe(true);
    for (const value of [null, '', '2026-02-29', '2026-1-01', '2026-11-11T00:00:00Z']) {
      expect(isDay(value)).toBe(false);
    }
    expect(readPositiveInt('7')).toBe(7);
    expect(readPositiveInt('007')).toBe(7);
    for (const value of [null, '', '0', '-3', '1.5', '1e3', ' 7', '2147483648']) {
      expect(readPositiveInt(value)).toBeUndefined();
    }
    expect(readPositiveInt('2147483647')).toBe(2_147_483_647);
    expect(readPositiveInt('365', 365)).toBe(365);
    expect(readPositiveInt('366', 365)).toBeUndefined();
  });

  it('citește perioada din URL și lasă API-ului capetele lipsă sau invalide', () => {
    expect(readPeriod(search('de=2026-10-01&pana=2026-10-31'))).toEqual({
      de: '2026-10-01',
      pana: '2026-10-31',
    });
    expect(readPeriod(search('de=2026-10-01&pana=31.10.2026'))).toEqual({ de: '2026-10-01' });
    expect(readPeriod(search('de=2026-13-01'))).toEqual({});
    expect(periodSearch({ de: '2026-10-01' }).toString()).toBe('de=2026-10-01');
    expect(periodSearch({}).toString()).toBe('');
  });

  it('R2: citește filtrele rapelurilor cu valorile implicite și le trimite înapoi API-ului', () => {
    const defaults = readRapeluriParams(search());
    expect(defaults).toEqual({ zile: 30, includeRestante: true });
    expect(raportKeys.rapeluri(defaults)).toEqual([
      'rapoarte',
      'rapeluri',
      { zile: 30, includeRestante: true },
    ]);
    expect(rapeluriSearch(defaults).toString()).toBe('zile=30&includeRestante=true');
    const filtered = readRapeluriParams(
      search('zile=60&includeRestante=false&specieId=2&medicamentId=5'),
    );
    expect(filtered).toEqual({ zile: 60, includeRestante: false, specieId: 2, medicamentId: 5 });
    expect(rapeluriSearch(filtered).toString()).toBe(
      'zile=60&includeRestante=false&specieId=2&medicamentId=5',
    );
    expect(
      readRapeluriParams(search('zile=400&includeRestante=nu&specieId=0&medicamentId=abc')),
    ).toEqual(defaults);
  });

  it('R4: citește medicii repetați din URL, fără duplicate, și îi trimite repetat', () => {
    expect(
      readOcupareParams(
        search('de=2026-11-01&pana=2026-11-30&medicId=2&medicId=1&medicId=2&medicId=x&medicId=0'),
      ),
    ).toEqual({ de: '2026-11-01', pana: '2026-11-30', medicId: [2, 1] });
    expect(readOcupareParams(search('medicId=abc'))).toEqual({});
    expect(
      ocupareSearch({ de: '2026-11-01', pana: '2026-11-30', medicId: [1, 2] }).toString(),
    ).toBe('de=2026-11-01&pana=2026-11-30&medicId=1&medicId=2');
    expect(ocupareSearch({}).toString()).toBe('');
  });

  it('R5: acceptă doar stările de stoc și valorile booleene cunoscute', () => {
    expect(
      readStocParams(search('de=2026-09-13&pana=2026-11-11&stareStoc=critic&esteVaccin=true')),
    ).toEqual({ de: '2026-09-13', pana: '2026-11-11', stareStoc: 'critic', esteVaccin: true });
    expect(readStocParams(search('stareStoc=CRITIC&esteVaccin=1'))).toEqual({});
    expect(readStocParams(search('esteVaccin=false'))).toEqual({ esteVaccin: false });
    expect(stocSearch({ stareStoc: 'atentie', esteVaccin: false }).toString()).toBe(
      'stareStoc=atentie&esteVaccin=false',
    );
    expect(stocSearch({}).toString()).toBe('');
  });

  it('R1: deschide tabul din URL și revine la istoricul medical pentru valori necunoscute', () => {
    expect(FISA_TABS).toEqual(['istoric', 'vaccinari', 'greutate', 'programari']);
    for (const tab of FISA_TABS) expect(readFisaTab(tab)).toBe(tab);
    for (const value of [null, '', 'facturi', 'Vaccinari']) {
      expect(readFisaTab(value)).toBe('istoric');
    }
  });

  it('invalidarea „rapoarte” atinge toate cheile rapoartelor și nimic altceva', async () => {
    const client = new QueryClient();
    const keys = [
      raportKeys.fisa(3),
      raportKeys.rapeluri({ zile: 30, includeRestante: true }),
      raportKeys.incasari({}),
      raportKeys.ocupare({ medicId: [1] }),
      raportKeys.stoc({ stareStoc: 'critic' }),
      raportKeys.specii({ de: '2026-01-01' }),
    ];
    for (const key of keys) {
      expect(key[0]).toBe(raportKeys.all[0]);
      client.setQueryData(key, {});
    }
    client.setQueryData(['medicamente', 'list'], {});
    await client.invalidateQueries({ queryKey: raportKeys.all, refetchType: 'none' });
    for (const key of keys) expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    expect(client.getQueryState(['medicamente', 'list'])?.isInvalidated).toBe(false);
    client.clear();
  });
});

const presetTable = (presets: ReturnType<typeof incasariPresets>) =>
  presets.map(({ label, value: [de, pana] }) => [label, de, pana]);

describe('Rapoarte F8 — perioade rapide', () => {
  it('R3: oferă lunile și anul curent până azi, plus luna trecută întreagă', () => {
    expect(presetTable(incasariPresets(today()))).toEqual([
      ['Luna curentă', '2026-11-01', '2026-11-11'],
      ['Luna trecută', '2026-10-01', '2026-10-31'],
      ['Ultimele 3 luni', '2026-09-01', '2026-11-11'],
      ['Ultimele 6 luni', '2026-06-01', '2026-11-11'],
      ['Anul curent', '2026-01-01', '2026-11-11'],
    ]);
    expect(incasariPresets(clinicDate('2026-03-31'))[1].value).toEqual([
      '2026-02-01',
      '2026-02-28',
    ]);
  });

  it('R4: oferă săptămâna curentă de luni până duminică și lunile întregi din jur', () => {
    expect(presetTable(ocuparePresets(today()))).toEqual([
      ['Săptămâna curentă', '2026-11-09', '2026-11-15'],
      ['Luna curentă', '2026-11-01', '2026-11-30'],
      ['Luna trecută', '2026-10-01', '2026-10-31'],
      ['Luna viitoare', '2026-12-01', '2026-12-31'],
    ]);
    expect(ocuparePresets(clinicDate('2026-11-15'))[0].value).toEqual(['2026-11-09', '2026-11-15']);
  });

  it('R5: oferă ultimele 30, 60 și 90 de zile, inclusiv ziua de azi', () => {
    expect(presetTable(stocPresets(today()))).toEqual([
      ['Ultimele 30 de zile', '2026-10-13', '2026-11-11'],
      ['Ultimele 60 de zile', '2026-09-13', '2026-11-11'],
      ['Ultimele 90 de zile', '2026-08-14', '2026-11-11'],
    ]);
  });

  it('R6: oferă ultimele 12 și 6 luni până azi, anul curent și anul trecut', () => {
    expect(presetTable(speciiPresets(today()))).toEqual([
      ['Ultimele 12 luni', '2025-11-12', '2026-11-11'],
      ['Ultimele 6 luni', '2026-05-12', '2026-11-11'],
      ['Anul curent', '2026-01-01', '2026-11-11'],
      ['Anul trecut', '2025-01-01', '2025-12-31'],
    ]);
  });

  it('aplică intervalul doar complet sau golit; ciorna abandonată păstrează perioada aplicată', () => {
    expect(periodFilterChange(null, ['2026-10-01', null])).toEqual({
      draft: ['2026-10-01', null],
    });
    expect(periodFilterChange(['2026-10-01', null], [null, null])).toEqual({ draft: null });
    expect(periodFilterChange(['2026-10-01', null], ['2026-10-01', '2026-10-31'])).toEqual({
      draft: null,
      apply: { de: '2026-10-01', pana: '2026-10-31' },
    });
    expect(periodFilterChange(null, [null, null])).toEqual({ draft: null, apply: {} });
    expect(numberTick(1234.56)).toBe('1.235');
  });

  it('R3–R6: perioadele rapide rămân zile întregi ale clinicii la schimbarea orei (Europe/Bucharest)', () => {
    expect(incasariPresets(clinicDate('2024-04-15'))[1].value).toEqual([
      '2024-03-01',
      '2024-03-31',
    ]);
    expect(incasariPresets(clinicDate('2027-11-15'))[1].value).toEqual([
      '2027-10-01',
      '2027-10-31',
    ]);
    expect(presetTable(ocuparePresets(clinicDate('2027-10-31'))).slice(0, 2)).toEqual([
      ['Săptămâna curentă', '2027-10-25', '2027-10-31'],
      ['Luna curentă', '2027-10-01', '2027-10-31'],
    ]);
    expect(presetTable(ocuparePresets(clinicDate('2024-03-31'))).slice(0, 2)).toEqual([
      ['Săptămâna curentă', '2024-03-25', '2024-03-31'],
      ['Luna curentă', '2024-03-01', '2024-03-31'],
    ]);
    expect(stocPresets(clinicDate('2026-03-30'))[0].value).toEqual(['2026-03-01', '2026-03-30']);
    expect(
      speciiPresets(clinicDate('2026-03-29'))
        .slice(0, 2)
        .map((preset) => preset.value),
    ).toEqual([
      ['2025-03-30', '2026-03-29'],
      ['2025-09-30', '2026-03-29'],
    ]);
  });

  it('R3–R6: perioadele rapide nu depind de fusul orar al browserului', () => {
    // „Azi” vine din conversia unui moment, ca în `clinicNow()`.
    const allPresets = (value: string) =>
      [incasariPresets, ocuparePresets, stocPresets, speciiPresets].map((presets) =>
        presetTable(presets(clinicDate(`${value}T10:00:00Z`))),
      );
    const days = ['2026-11-11', '2026-11-01', '2026-10-28', '2025-10-05', '2026-03-29'];
    try {
      vi.stubEnv('TZ', 'Europe/Bucharest');
      const expected = days.map(allPresets);
      for (const zone of ['America/New_York', 'America/Los_Angeles', 'Australia/Sydney', 'UTC']) {
        vi.stubEnv('TZ', zone);
        expect(days.map(allPresets), zone).toEqual(expected);
      }
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

type Prescriptie = FisaPacientDto['consultatii'][number]['prescriptii'][number];
const meloxicam = {
  medicament: 'Meloxicam',
  cantitate: 0.5,
  unitate: 'ml',
  doza: '0,1 ml/kg pe zi',
  durataZile: 5,
  instructiuni: 'După masă',
  eliberat: true,
} satisfies Prescriptie;

describe('R1 — logica fișei pacientului', () => {
  it('R1: stabilește starea și culoarea rapelului după ziua clinicii, nu după UTC', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-10T22:30:00Z'));
    const dates = ['2026-11-10', '2026-11-11', '2026-12-11', '2026-12-12'];
    expect(rapelStatus(null)).toBe('fara');
    expect(dates.map((date) => rapelStatus(date))).toEqual([
      'restant',
      'curand',
      'curand',
      'valabil',
    ]);
    expect(dates.map((date) => nextRapelColor(date))).toEqual(['red', 'orange', 'orange', 'teal']);
  });

  it('R1: numără zilele de la ultima vizită în ziua clinicii', () => {
    expect(daysSince(TODAY, TODAY)).toBe(0);
    expect(daysSince('2026-11-09T23:30:00Z', TODAY)).toBe(1);
    expect(daysSince('2026-10-20T10:00:00Z', TODAY)).toBe(22);
  });

  it('R1: descrie prescripția cu cantitatea, doza, durata acordată și instrucțiunile', () => {
    expect(prescriptionText(meloxicam)).toBe(
      'Meloxicam — 0,5 ml, 0,1 ml/kg pe zi, 5 zile (După masă)',
    );
    expect(prescriptionText({ ...meloxicam, durataZile: 1, instructiuni: null })).toBe(
      'Meloxicam — 0,5 ml, 0,1 ml/kg pe zi, 1 zi',
    );
    expect(prescriptionText({ ...meloxicam, durataZile: 20, instructiuni: null })).toBe(
      'Meloxicam — 0,5 ml, 0,1 ml/kg pe zi, 20 de zile',
    );
    expect(prescriptionText({ ...meloxicam, durataZile: null, instructiuni: null })).toBe(
      'Meloxicam — 0,5 ml, 0,1 ml/kg pe zi',
    );
  });

  it('R1: numește PDF-ul ca serverul, Fisa-<NumeAnimal>-<AAAA-LL-ZZ>.pdf, fără caractere nesigure', () => {
    expect(fisaPdfFilename('Rex', TODAY)).toBe('Fisa-Rex-2026-11-11.pdf');
    expect(fisaPdfFilename('Țăruș Ștefan', TODAY)).toBe('Fisa-Țăruș-Ștefan-2026-11-11.pdf');
    expect(fisaPdfFilename('  Bobi / „Junior”  ', TODAY)).toBe('Fisa-Bobi-Junior-2026-11-11.pdf');
    expect(fisaPdfFilename('S\u0326tefan', TODAY)).toBe('Fisa-\u0218tefan-2026-11-11.pdf');
    expect(fisaPdfFilename('???', TODAY)).toBe('Fisa-Pacient-2026-11-11.pdf');
  });

  it('R1: preia numele PDF-ului din Content-Disposition, preferând filename* (RFC 6266)', () => {
    for (const header of [undefined, 123, 'attachment']) {
      expect(filenameFromDisposition(header)).toBeNull();
    }
    expect(filenameFromDisposition('attachment; filename="Fisa-Rex-2026-11-11.pdf"')).toBe(
      'Fisa-Rex-2026-11-11.pdf',
    );
    expect(
      filenameFromDisposition(
        `attachment; filename="Fisa-Tarus-2026-11-11.pdf"; filename*=UTF-8''Fisa-%C8%9A%C4%83ru%C8%99-2026-11-11.pdf`,
      ),
    ).toBe('Fisa-Țăruș-2026-11-11.pdf');
    expect(
      filenameFromDisposition(`attachment; filename="Fisa-Rex.pdf"; filename*=UTF-8''%E0%A4%A`),
    ).toBe('Fisa-Rex.pdf');
    expect(filenameFromDisposition(`ATTACHMENT; FILENAME*=utf-8''Fisa-%C8%98tefan.pdf`)).toBe(
      'Fisa-Ștefan.pdf',
    );
  });
});

const rapel = (
  values: Partial<RapelDto> & Pick<RapelDto, 'vaccinareId' | 'dataRapel' | 'zileRamase'>,
): RapelDto => ({
  animalId: 11,
  animalNume: 'Max',
  specieId: 1,
  specie: 'Câine',
  proprietarId: 7,
  proprietar: 'Popescu Ion',
  telefon: '0722123456',
  email: 'ion@exemplu.ro',
  medicamentId: 5,
  vaccin: 'Nobivac DHPPi',
  dataAdministrarii: '2025-08-25',
  areProgramare: false,
  ...values,
});
const rapeluri = {
  items: [
    rapel({ vaccinareId: 101, dataRapel: '2026-08-25', zileRamase: -78 }),
    rapel({
      vaccinareId: 102,
      animalId: 12,
      animalNume: 'Mia',
      specieId: 2,
      specie: 'Pisică',
      proprietarId: 8,
      proprietar: 'Ionescu Maria',
      telefon: '0733123456',
      email: null,
      medicamentId: 6,
      vaccin: 'Felocell CVR',
      dataAdministrarii: '2025-11-16',
      dataRapel: '2026-11-16',
      zileRamase: 5,
      areProgramare: true,
    }),
    rapel({
      vaccinareId: 103,
      animalId: 13,
      animalNume: 'Bobi',
      proprietarId: 9,
      proprietar: 'Georgescu Dan',
      telefon: '0744123456',
      email: 'dan@exemplu.ro',
      medicamentId: 7,
      vaccin: 'Rabisin',
      dataAdministrarii: '2025-12-01',
      dataRapel: '2026-12-01',
      zileRamase: 20,
    }),
  ],
  sumar: { total: 3, restante: 1, urmatoarele7Zile: 1, faraProgramare: 2 },
} satisfies RapeluriDto;

describe('R2 — logica rapelurilor', () => {
  const dates = [
    '2026-08-25',
    '2026-11-10',
    '2026-11-11',
    '2026-11-15',
    '2026-11-16',
    '2026-12-11',
    '2026-12-12',
  ].map((dataRapel) => ({ dataRapel }));

  it('R2: grupează rapelurile pe săptămâni luni–duminică din orizont, cu restanțele într-o singură bară', () => {
    expect(rapelBuckets(dates, 30, true, TODAY)).toEqual([
      { eticheta: 'Restante', nr: 2, restante: true },
      { eticheta: '11.11–15.11', nr: 2, restante: false },
      { eticheta: '16.11–22.11', nr: 1, restante: false },
      { eticheta: '23.11–29.11', nr: 0, restante: false },
      { eticheta: '30.11–06.12', nr: 0, restante: false },
      { eticheta: '07.12–11.12', nr: 1, restante: false },
    ]);
  });

  it('R2: fără restanțe, graficul are doar săptămânile orizontului, tăiate la ultima zi', () => {
    expect(rapelBuckets(dates, 7, false, TODAY)).toEqual([
      { eticheta: '11.11–15.11', nr: 2, restante: false },
      { eticheta: '16.11–18.11', nr: 1, restante: false },
    ]);
  });

  it('R2: oferă orizonturile 7–90 de zile și colorează data: restant roșu, ≤ 7 zile portocaliu', () => {
    expect(RAPEL_ORIZONTURI).toEqual([7, 14, 30, 60, 90]);
    expect([-1, 0, 7, 8, 90].map(rapelDateColor)).toEqual([
      'red',
      'orange',
      'orange',
      'gray',
      'gray',
    ]);
  });

  it('R2: exportă CSV-ul cu BOM, „;” și valorile formatate ca pe ecran', () => {
    expect(csvLines(buildCsv(rapeluriCsvColumns, rapeluri.items))).toEqual([
      'Data rapelului;Zile rămase;Animal;Specie;Vaccin;Ultima administrare;Proprietar;Telefon;Email;Programat',
      '25.08.2026;-78;Max;Câine;Nobivac DHPPi;25.08.2025;Popescu Ion;0722 123 456;ion@exemplu.ro;Nu',
      '16.11.2026;5;Mia;Pisică;Felocell CVR;16.11.2025;Ionescu Maria;0733 123 456;;Da',
      '01.12.2026;20;Bobi;Câine;Rabisin;01.12.2025;Georgescu Dan;0744 123 456;dan@exemplu.ro;Nu',
      '',
    ]);
    expect(buildCsv(rapeluriCsvColumns, [])).toMatch(/^\uFEFFData rapelului;.*;Programat\r\n$/);
  });
});

const incasari = {
  perioada: { de: '2026-10-01', pana: '2026-11-11' },
  sumar: {
    totalIncasat: 9324.5,
    nrFacturi: 12,
    valoareMedie: 777.04,
    totalPerioadaAnterioara: 8290,
    variatiePct: 12.5,
  },
  peLuni: [
    { luna: '2026-10', total: 4100, nrFacturi: 5 },
    { luna: '2026-11', total: 5224.5, nrFacturi: 7 },
  ],
  peMedici: [
    { medicId: 1, medic: 'Popescu Ana', total: 6000, nrFacturi: 8, procent: 64.3 },
    { medicId: 2, medic: 'Ionescu Mihai', total: 3324.5, nrFacturi: 4, procent: 35.7 },
  ],
  peCategorii: [
    { categorie: 'consultatie', total: 5000, procent: 53.6 },
    { categorie: 'vaccinare', total: 2324.5, procent: 24.9 },
    { categorie: 'medicamente', total: 2000, procent: 21.5 },
  ],
  peMetode: [
    { metodaPlata: 'card', total: 6000, nrFacturi: 7 },
    { metodaPlata: 'numerar', total: 2324.5, nrFacturi: 4 },
    { metodaPlata: 'transfer', total: 1000, nrFacturi: 1 },
  ],
} satisfies IncasariDto;

describe('R3 — logica încasărilor', () => {
  it('R3: formatează procentele cu o zecimală și variația cu semn față de perioada anterioară', () => {
    expect([null, 0, 7, 12.5].map(formatPct)).toEqual(['—', '0%', '7%', '12,5%']);
    expect(periodVariation(null)).toBeUndefined();
    expect(periodVariation(12.5)).toEqual({
      value: '+12,5% față de perioada anterioară',
      positive: true,
    });
    expect(periodVariation(-20.5)).toEqual({
      value: '-20,5% față de perioada anterioară',
      positive: false,
    });
    expect(periodVariation(0)).toEqual({
      value: '0% față de perioada anterioară',
      positive: true,
    });
  });

  it('R3: exportă câte un CSV pentru luni, medici și categorii, cu lunile scrise „nov. 2026”', () => {
    expect(csvLines(buildCsv(incasariLuniCsv, incasari.peLuni))).toEqual([
      'Luna;Facturi;Total (lei)',
      'oct. 2026;5;4100',
      'nov. 2026;7;5224,50',
      '',
    ]);
    expect(csvLines(buildCsv(incasariMediciCsv, incasari.peMedici))).toEqual([
      'Medic;Facturi;Total (lei);Procent (%)',
      'Popescu Ana;8;6000;64,30',
      'Ionescu Mihai;4;3324,50;35,70',
      '',
    ]);
    expect(csvLines(buildCsv(incasariCategoriiCsv, incasari.peCategorii))).toEqual([
      'Categorie;Total (lei);Procent (%)',
      'Consultații;5000;53,60',
      'Vaccinări;2324,50;24,90',
      'Medicamente;2000;21,50',
      '',
    ]);
  });
});

const ocupare = {
  perioada: { de: '2026-11-01', pana: '2026-11-30' },
  zileLucratoare: 21,
  medici: [
    {
      medicId: 1,
      medic: 'Popescu Ana',
      total: 120,
      efectuate: 90,
      programate: 18,
      anulate: 8,
      neprezentari: 4,
      minuteOcupate: 7290,
      rataAnularePct: 6.7,
      rataNeprezentarePct: 3.3,
      gradOcuparePct: 72.3,
    },
    {
      medicId: 2,
      medic: 'Ionescu Mihai',
      total: 150,
      efectuate: 120,
      programate: 21,
      anulate: 3,
      neprezentari: 6,
      minuteOcupate: 9300,
      rataAnularePct: 2,
      rataNeprezentarePct: 4,
      gradOcuparePct: 92.3,
    },
    {
      medicId: 3,
      medic: 'Dumitru Elena',
      total: 0,
      efectuate: 0,
      programate: 0,
      anulate: 0,
      neprezentari: 0,
      minuteOcupate: 0,
      rataAnularePct: null,
      rataNeprezentarePct: null,
      gradOcuparePct: 0,
    },
  ],
  peSaptamani: [
    {
      saptamana: '2026-11-02',
      medicId: 1,
      medic: 'Popescu Ana',
      total: 30,
      efectuate: 25,
      anulate: 2,
    },
    {
      saptamana: '2026-11-09',
      medicId: 2,
      medic: 'Ionescu Mihai',
      total: 40,
      efectuate: 35,
      anulate: 1,
    },
  ],
  peZileSaptamana: [
    { ziSaptamana: 2, total: 5 },
    { ziSaptamana: 5, total: 7 },
  ],
} satisfies OcupareDto;

describe('R4 — logica ocupării', () => {
  it('R4: colorează gradul de ocupare: verde sub 70%, portocaliu 70–90%, roșu peste 90%', () => {
    expect([null, 0, 69.9, 70, 90, 90.1, 120].map(occupancyColor)).toEqual([
      'teal',
      'teal',
      'teal',
      'orange',
      'orange',
      'red',
      'red',
    ]);
  });

  it('R4: graficele au toate săptămânile perioadei și zilele Luni–Vineri, cu zero unde lipsesc date', () => {
    expect(weeklySeries(ocupare)).toEqual([
      { eticheta: 'Săpt. 26.10', m1: 0, m2: 0, m3: 0 },
      { eticheta: 'Săpt. 02.11', m1: 30, m2: 0, m3: 0 },
      { eticheta: 'Săpt. 09.11', m1: 0, m2: 40, m3: 0 },
      { eticheta: 'Săpt. 16.11', m1: 0, m2: 0, m3: 0 },
      { eticheta: 'Săpt. 23.11', m1: 0, m2: 0, m3: 0 },
      { eticheta: 'Săpt. 30.11', m1: 0, m2: 0, m3: 0 },
    ]);
    expect(weekdaySeries(ocupare.peZileSaptamana)).toEqual([
      { zi: 'Luni', total: 0 },
      { zi: 'Marți', total: 5 },
      { zi: 'Miercuri', total: 0 },
      { zi: 'Joi', total: 0 },
      { zi: 'Vineri', total: 7 },
    ]);
  });

  it('graficele folosesc, în ordine, paleta din UI.md §2', () => {
    expect(CHART_COLORS.slice(0, 8)).toEqual(
      ['teal-6', 'blue-6', 'grape-6', 'orange-6', 'cyan-6', 'pink-6', 'lime-7', 'indigo-6'].map(
        (shade) => `var(--mantine-color-${shade})`,
      ),
    );
  });

  it('R4: exportă tabelul pe medici, cu ratele goale când medicul nu are programări', () => {
    expect(csvLines(buildCsv(ocupareCsvColumns, ocupare.medici))).toEqual([
      'Medic;Programări;Efectuate;Programate;Anulate;Neprezentări;Minute ocupate;Rata anulărilor (%);Rata neprezentărilor (%);Grad de ocupare (%)',
      'Popescu Ana;120;90;18;8;4;7290;6,70;3,30;72,30',
      'Ionescu Mihai;150;120;21;3;6;9300;2;4;92,30',
      'Dumitru Elena;0;0;0;0;0;0;;;0',
      '',
    ]);
  });
});

type StocItem = StocRaportDto['items'][number];
const stoc = {
  perioada: { de: '2026-10-13', pana: '2026-11-11' },
  sumar: { critic: 1, atentie: 1, ok: 2, valoareStoc: 2574.5, valoareConsum: 637.5 },
  items: [
    {
      medicamentId: 1,
      denumire: 'Amoxicilină 250 mg',
      forma: 'comprimate',
      unitateMasura: 'buc',
      esteVaccin: false,
      pretUnitar: 1.5,
      stocCurent: 3,
      stocMinim: 20,
      stareStoc: 'critic',
      consumPerioada: 45,
      consumMediuZi: 1.5,
      zileAcoperire: 2,
      valoareStoc: 4.5,
      valoareConsum: 67.5,
      necesarComanda: 37,
    },
    {
      medicamentId: 2,
      denumire: 'Nobivac DHPPi',
      forma: 'flacon',
      unitateMasura: 'doză',
      esteVaccin: true,
      pretUnitar: 45,
      stocCurent: 12,
      stocMinim: 10,
      stareStoc: 'atentie',
      consumPerioada: 6,
      consumMediuZi: 0.2,
      zileAcoperire: 60,
      valoareStoc: 540,
      valoareConsum: 270,
      necesarComanda: 8,
    },
    {
      medicamentId: 3,
      denumire: 'Meloxicam 1,5 mg/ml',
      forma: 'suspensie orală',
      unitateMasura: 'ml',
      esteVaccin: false,
      pretUnitar: 2.5,
      stocCurent: 500,
      stocMinim: 100,
      stareStoc: 'ok',
      consumPerioada: 120,
      consumMediuZi: 4,
      zileAcoperire: 125,
      valoareStoc: 1250,
      valoareConsum: 300,
      necesarComanda: 0,
    },
    {
      medicamentId: 4,
      denumire: 'Ser fiziologic 500 ml',
      forma: null,
      unitateMasura: 'flacon',
      esteVaccin: false,
      pretUnitar: 7.8,
      stocCurent: 100,
      stocMinim: 10,
      stareStoc: 'ok',
      consumPerioada: 0,
      consumMediuZi: 0,
      zileAcoperire: null,
      valoareStoc: 780,
      valoareConsum: 0,
      necesarComanda: 0,
    },
  ],
} satisfies StocRaportDto;

describe('R5 — logica stocului', () => {
  it('R5: afișează zilele de acoperire cu acordul numeralului și „∞” fără consum', () => {
    expect([null, 1, 2, 60, 101].map(formatAcoperire)).toEqual([
      '∞',
      '1 zi',
      '2 zile',
      '60 de zile',
      '101 zile',
    ]);
  });

  it('R5: graficul de consum păstrează primele 10 valori pozitive, descrescător și apoi alfabetic', () => {
    const item = (denumire: string, valoareConsum: number): StocItem => ({
      ...stoc.items[3],
      denumire,
      valoareConsum,
    });
    const items = [
      item('Ser fiziologic 500 ml', 0),
      item('Zinc', 50),
      item('Amoxicilină', 50),
      ...Array.from({ length: 10 }, (_, index) => item(`Produs ${index + 1}`, index * 10 + 11)),
    ];
    expect(topConsum(items).map((row) => row.denumire)).toEqual([
      'Produs 10',
      'Produs 9',
      'Produs 8',
      'Produs 7',
      'Produs 6',
      'Produs 5',
      'Amoxicilină',
      'Zinc',
      'Produs 4',
      'Produs 3',
    ]);
    expect(items.slice(0, 3).map((row) => row.denumire)).toEqual([
      'Ser fiziologic 500 ml',
      'Zinc',
      'Amoxicilină',
    ]);
  });

  it('R5: exportă necesarul de comandă doar pentru stocul critic și în atenție, plus tabelul complet cu „∞”', () => {
    expect(csvLines(buildCsv(necesarCsvColumns, necesarComanda(stoc.items)))).toEqual([
      'Denumire;Unitate;Stoc curent;Stoc minim;Necesar comandă',
      'Amoxicilină 250 mg;buc;3;20;37',
      'Nobivac DHPPi;doză;12;10;8',
      '',
    ]);
    expect(csvLines(buildCsv(stocCsvColumns, stoc.items))).toEqual([
      'Denumire;Formă;Vaccin;Unitate;Preț unitar (lei);Stoc curent;Stoc minim;Stare;Consum în perioadă;Consum mediu pe zi;Zile de acoperire;Valoare stoc (lei);Valoare consum (lei);Necesar comandă',
      'Amoxicilină 250 mg;comprimate;Nu;buc;1,50;3;20;Critic;45;1,50;2;4,50;67,50;37',
      'Nobivac DHPPi;flacon;Da;doză;45;12;10;Atenție;6;0,20;60;540;270;8',
      'Meloxicam 1,5 mg/ml;suspensie orală;Nu;ml;2,50;500;100;Suficient;120;4;125;1250;300;0',
      'Ser fiziologic 500 ml;;Nu;flacon;7,80;100;10;Suficient;0;0;∞;780;0;0',
      '',
    ]);
  });
});

const specii = {
  perioada: { de: '2025-11-12', pana: '2026-11-11' },
  totalConsultatii: 22,
  specii: [
    {
      specieId: 1,
      specie: 'Câine',
      pacientiActivi: 40,
      consultatii: 15,
      pacientiConsultati: 12,
      venit: 4500,
      venitMediuConsultatie: 300,
    },
    {
      specieId: 2,
      specie: 'Pisică',
      pacientiActivi: 25,
      consultatii: 6,
      pacientiConsultati: 5,
      venit: 1250.5,
      venitMediuConsultatie: 208.42,
    },
    {
      specieId: 4,
      specie: 'Papagal',
      pacientiActivi: 3,
      consultatii: 1,
      pacientiConsultati: 1,
      venit: 150,
      venitMediuConsultatie: 150,
    },
    {
      specieId: 3,
      specie: 'Iepure',
      pacientiActivi: 2,
      consultatii: 0,
      pacientiConsultati: 0,
      venit: 0,
      venitMediuConsultatie: null,
    },
  ],
  topServicii: [
    { specieId: 1, specie: 'Câine', serviciu: 'Consultație generală', nr: 15 },
    { specieId: 1, specie: 'Câine', serviciu: 'Vaccinare', nr: 9 },
    { specieId: 2, specie: 'Pisică', serviciu: 'Consultație generală', nr: 6 },
  ],
} satisfies SpeciiRaportDto;

describe('R6 — logica statisticilor pe specii', () => {
  it('R6: grupează serviciile frecvente doar pentru speciile cu consultații, în ordinea tabelului', () => {
    expect(
      topServiciiPeSpecii(specii).map(({ specie, servicii }) => [
        specie,
        servicii.map((item) => `${item.serviciu} (${item.nr})`),
      ]),
    ).toEqual([
      ['Câine', ['Consultație generală (15)', 'Vaccinare (9)']],
      ['Pisică', ['Consultație generală (6)']],
      ['Papagal', []],
    ]);
  });

  it('R6: exportă tabelul pe specii, cu venitul mediu gol fără consultații', () => {
    expect(csvLines(buildCsv(speciiCsvColumns, specii.specii))).toEqual([
      'Specie;Pacienți activi;Consultații;Pacienți consultați;Venit (lei);Venit mediu pe consultație (lei)',
      'Câine;40;15;12;4500;300',
      'Pisică;25;6;5;1250,50;208,42',
      'Papagal;3;1;1;150;150',
      'Iepure;2;0;0;0;',
      '',
    ]);
  });
});

describe('Ecranele rapoartelor pe roluri', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-11T08:00:00Z'));
  });

  it('meniul și rutele rapoartelor au etichetele și rolurile din UI.md', () => {
    expect(
      navigation
        .filter((item) => item.path.startsWith('/rapoarte/'))
        .map((item) => [item.path, item.label, item.roles]),
    ).toEqual([
      ['/rapoarte/rapeluri', 'Rapeluri scadente', ['admin', 'receptie', 'medic']],
      ['/rapoarte/incasari', 'Încasări', ['admin']],
      ['/rapoarte/ocupare', 'Ocuparea medicilor', ['admin']],
      ['/rapoarte/stoc', 'Stoc și consum', ['admin', 'receptie', 'medic']],
      ['/rapoarte/specii', 'Statistici pe specii', ['admin', 'medic']],
    ]);
  });

  const rapeluriHeader = [
    'Data rapelului',
    'Zile rămase',
    'Animal',
    'Specie',
    'Vaccin',
    'Ultima administrare',
    'Proprietar',
    'Telefon',
    'Email',
    'Programat',
  ];
  const renderRapeluri = (role: Rol) =>
    renderPage(RapeluriPage, '/rapoarte/rapeluri', role, (client) =>
      client.setQueryData(raportKeys.rapeluri(readRapeluriParams(search())), rapeluri),
    );

  it.each(['admin', 'receptie'] as const)(
    'R2: %s vede rapelurile cu contactele proprietarilor și „Programează” pe fiecare rând',
    (role) => {
      const get = vi.spyOn(api, 'get');
      const html = renderRapeluri(role);
      expect(text(html)).toContain(
        '|Total rapeluri|3|Restante|1|În următoarele 7 zile|1|Fără programare|2|',
      );
      expect(
        ['Total rapeluri', 'Restante', 'În următoarele 7 zile'].map((title) =>
          kpiColor(html, title),
        ),
      ).toEqual([undefined, 'red', 'orange']);
      expect(tableRows(html)).toEqual([
        [...rapeluriHeader, 'Acțiuni'],
        [
          '25.08.2026',
          'acum 78 de zile',
          'Max',
          'Câine',
          'Nobivac DHPPi',
          '25.08.2025',
          'Popescu Ion',
          '0722 123 456',
          'ion@exemplu.ro',
          '',
          'Programează',
        ],
        [
          '16.11.2026',
          'în 5 zile',
          'Mia',
          'Pisică',
          'Felocell CVR',
          '16.11.2025',
          'Ionescu Maria',
          '0733 123 456',
          '—',
          '',
          'Programează',
        ],
        [
          '01.12.2026',
          'în 20 de zile',
          'Bobi',
          'Câine',
          'Rabisin',
          '01.12.2025',
          'Georgescu Dan',
          '0744 123 456',
          'dan@exemplu.ro',
          '',
          'Programează',
        ],
      ]);
      expect(count(html, 'aria-label="Programat"')).toBe(1);
      for (const href of [
        'href="/animale/11"',
        'href="/proprietari/7"',
        'href="tel:0722123456"',
        'href="mailto:ion@exemplu.ro"',
      ]) {
        expect(html).toContain(href);
      }
      expect(buttons(html).filter((item) => item.label === 'Programează')).toEqual(
        Array.from({ length: 3 }, () => ({ label: 'Programează', disabled: false, tab: false })),
      );
      expect(button(html, 'Export CSV')?.disabled).toBe(false);
      expect(get).not.toHaveBeenCalled();
    },
  );

  it('R2: medicul vede aceleași rapeluri, fără coloana de acțiuni', () => {
    const html = renderRapeluri('medic');
    const rows = tableRows(html);
    expect(rows[0]).toEqual(rapeluriHeader);
    expect(rows.map((row) => row[2])).toEqual(['Animal', 'Max', 'Mia', 'Bobi']);
    expect(rows.every((row) => row.length === rapeluriHeader.length)).toBe(true);
    expect(html).not.toContain('Programează');
    expect(button(html, 'Export CSV')?.disabled).toBe(false);
  });

  it('R3: afișează KPI-urile cu variația, tabelele în lei și câte un export CSV per tabel', () => {
    const get = vi.spyOn(api, 'get');
    const html = renderPage(IncasariPage, '/rapoarte/incasari', 'admin', (client) =>
      client.setQueryData(raportKeys.incasari(readPeriod(search())), incasari),
    );
    expect(text(html)).toContain(
      '|Total încasat|9.324,50 lei|Perioada anterioară: 8.290,00 lei|+12,5% față de perioada anterioară|Facturi plătite|12|Valoarea medie a unei facturi|777,04 lei|',
    );
    expect(html).toMatch(
      /<div[^>]*color:var\(--mantine-color-teal-[a-z]+\)[^>]*><svg[^>]*tabler-icon-arrow-up-right/,
    );
    expect(tableRows(html)).toEqual([
      ['Medic', 'Facturi', 'Total', 'Procent'],
      ['Popescu Ana', '8', '6.000,00 lei', '64,3%'],
      ['Ionescu Mihai', '4', '3.324,50 lei', '35,7%'],
      ['Categorie', 'Total', 'Procent'],
      ['Consultații', '5.000,00 lei', '53,6%'],
      ['Vaccinări', '2.324,50 lei', '24,9%'],
      ['Medicamente', '2.000,00 lei', '21,5%'],
      ['Metodă', 'Facturi', 'Total'],
      ['Card', '7', '6.000,00 lei'],
      ['Numerar', '4', '2.324,50 lei'],
      ['Transfer bancar', '1', '1.000,00 lei'],
    ]);
    expect(
      buttons(html)
        .filter((item) => item.label === 'Export CSV')
        .map((item) => item.disabled),
    ).toEqual([false, false, false]);
    expect(labels(html)).toContain('01.10.2026 – 11.11.2026');
    expect(html).toContain('Doar facturile plătite, după data plății, în ora României.');
    expect(get).not.toHaveBeenCalled();
  });

  it('R3: o perioadă fără încasări afișează stări goale și dezactivează exporturile fără rânduri', () => {
    const empty = {
      perioada: { de: '2026-11-01', pana: '2026-11-11' },
      sumar: {
        totalIncasat: 0,
        nrFacturi: 0,
        valoareMedie: 0,
        totalPerioadaAnterioara: 0,
        variatiePct: null,
      },
      peLuni: [{ luna: '2026-11', total: 0, nrFacturi: 0 }],
      peMedici: [],
      peCategorii: [],
      peMetode: [],
    } satisfies IncasariDto;
    const html = renderPage(
      IncasariPage,
      '/rapoarte/incasari?de=2026-11-01&pana=2026-11-11',
      'admin',
      (client) =>
        client.setQueryData(raportKeys.incasari({ de: '2026-11-01', pana: '2026-11-11' }), empty),
    );
    expect(text(html)).toContain(
      '|Total încasat|0,00 lei|Perioada anterioară: 0,00 lei|Facturi plătite|0|',
    );
    expect(html).not.toContain('față de perioada anterioară');
    expect(count(html, 'Nu există date pentru perioada aleasă.')).toBe(4);
    expect(
      buttons(html)
        .filter((item) => item.label === 'Export CSV')
        .map((item) => item.disabled),
    ).toEqual([false, true, true]);
    expect(labels(html)).toContain('01.11.2026 – 11.11.2026');
  });

  it('R4: afișează zilele lucrătoare, cardurile cu gradul de ocupare și tabelul pe medici', () => {
    const html = renderPage(OcuparePage, '/rapoarte/ocupare', 'admin', (client) =>
      client.setQueryData(raportKeys.ocupare(readOcupareParams(search())), ocupare),
    );
    expect(html).toContain('21 de zile lucrătoare în perioadă, câte 8 ore pe zi.');
    expect(text(html)).toContain(
      '|Popescu Ana|Grad de ocupare|72,3%|Programări|120|Rata anulărilor|6,7%|Rata neprezentărilor|3,3%|',
    );
    expect(text(html)).toContain(
      '|Dumitru Elena|Grad de ocupare|0%|Programări|0|Rata anulărilor|—|Rata neprezentărilor|—|',
    );
    expect(
      ['Popescu Ana', 'Ionescu Mihai', 'Dumitru Elena'].map((medic) =>
        progressColor(html, `Grad de ocupare ${medic}`),
      ),
    ).toEqual(['orange', 'red', 'teal']);
    expect(tableRows(html)).toEqual([
      [
        'Medic',
        'Programări',
        'Efectuate',
        'Programate',
        'Anulate',
        'Neprezentări',
        'Minute ocupate',
        'Rata anulărilor',
        'Rata neprezentărilor',
        'Grad de ocupare',
      ],
      ['Popescu Ana', '120', '90', '18', '8', '4', '7.290', '6,7%', '3,3%', '72,3%'],
      ['Ionescu Mihai', '150', '120', '21', '3', '6', '9.300', '2%', '4%', '92,3%'],
      ['Dumitru Elena', '0', '0', '0', '0', '0', '0', '—', '—', '0%'],
    ]);
    expect(text(html)).toContain('|Detalii pe medici|Export CSV|');
  });

  it('R4: filtrul pe medici afișează doar medicii aleși, iar fără rezultate un mesaj', () => {
    const filtered = renderPage(OcuparePage, '/rapoarte/ocupare?medicId=2', 'admin', (client) => {
      client.setQueryData(raportKeys.ocupare({}), ocupare);
      client.setQueryData(raportKeys.ocupare({ medicId: [2] }), {
        ...ocupare,
        medici: [ocupare.medici[1]],
        peSaptamani: [ocupare.peSaptamani[1]],
      });
    });
    expect(tableRows(filtered).map((row) => row[0])).toEqual(['Medic', 'Ionescu Mihai']);
    expect(filtered).not.toContain('Popescu Ana');
    const none = renderPage(OcuparePage, '/rapoarte/ocupare?medicId=9', 'admin', (client) => {
      client.setQueryData(raportKeys.ocupare({}), ocupare);
      client.setQueryData(raportKeys.ocupare({ medicId: [9] }), {
        ...ocupare,
        medici: [],
        peSaptamani: [],
        peZileSaptamana: [],
      });
    });
    expect(none).toContain('Nu există medici pentru filtrele alese.');
    expect(none).not.toContain('Detalii pe medici');
  });

  const renderStoc = (role: Rol, query = '', data: StocRaportDto = stoc) =>
    renderPage(StocPage, `/rapoarte/stoc${query ? `?${query}` : ''}`, role, (client) =>
      client.setQueryData(raportKeys.stoc(readStocParams(search(query))), data),
    );

  it.each(['admin', 'receptie'] as const)(
    'R5: %s vede stările stocului, rândul critic evidențiat și „Intrare în stoc”',
    (role) => {
      const html = renderStoc(role);
      expect(text(html)).toContain(
        '|Medicamente critice|1|Medicamente în atenție|1|Valoarea stocului|2.574,50 lei|Valoarea consumului în perioadă|637,50 lei|',
      );
      expect(
        ['Medicamente critice', 'Medicamente în atenție', 'Valoarea stocului'].map((title) =>
          kpiColor(html, title),
        ),
      ).toEqual(['red', 'orange', undefined]);
      expect(tableRows(html)).toEqual([
        [
          'Denumire',
          'Stoc curent',
          'Stoc minim',
          'Stare',
          'Consum în perioadă',
          'Consum mediu pe zi',
          'Zile de acoperire',
          'Necesar comandă',
          'Acțiuni',
        ],
        [
          'Amoxicilină 250 mg',
          '3 buc',
          '20 buc',
          'Critic',
          '45',
          '1,5',
          '2 zile',
          '37',
          'Intrare în stoc',
        ],
        [
          'Nobivac DHPPi Vaccin',
          '12 doză',
          '10 doză',
          'Atenție',
          '6',
          '0,2',
          '60 de zile',
          '8',
          'Intrare în stoc',
        ],
        [
          'Meloxicam 1,5 mg/ml',
          '500 ml',
          '100 ml',
          'Suficient',
          '120',
          '4',
          '125 de zile',
          '—',
          'Intrare în stoc',
        ],
        [
          'Ser fiziologic 500 ml',
          '100 flacon',
          '10 flacon',
          'Suficient',
          '0',
          '0',
          '∞',
          '—',
          'Intrare în stoc',
        ],
      ]);
      const tinted = [...html.matchAll(/<tr([^>]*)>((?:(?!<\/tr>)[\s\S])*)<\/tr>/g)]
        .filter(([, attrs]) => attrs.includes('var(--mantine-color-red-light)'))
        .map(([, , row]) => cell(row));
      expect(tinted).toHaveLength(1);
      expect(tinted[0]).toContain('Amoxicilină 250 mg');
      expect(labels(html).slice(0, 2)).toEqual(['Export necesar comandă', 'Export tot']);
      expect(
        buttons(html)
          .slice(0, 2)
          .map((item) => item.disabled),
      ).toEqual([false, false]);
    },
  );

  it('R5: medicul vede raportul de stoc, fără „Intrare în stoc”', () => {
    const html = renderStoc('medic');
    const rows = tableRows(html);
    expect(rows[0]).not.toContain('Acțiuni');
    expect(rows.map((row) => row[3])).toEqual([
      'Stare',
      'Critic',
      'Atenție',
      'Suficient',
      'Suficient',
    ]);
    expect(html).not.toContain('Intrare în stoc');
    expect(button(html, 'Export tot')?.disabled).toBe(false);
  });

  it('R5: fără medicamente critice sau în atenție, exportul necesarului de comandă e dezactivat', () => {
    const html = renderStoc('admin', 'stareStoc=ok', { ...stoc, items: stoc.items.slice(2) });
    expect(tableRows(html).map((row) => row[0])).toEqual([
      'Denumire',
      'Meloxicam 1,5 mg/ml',
      'Ser fiziologic 500 ml',
    ]);
    expect(text(html)).toContain('|Medicamente critice|1|Medicamente în atenție|1|');
    expect(button(html, 'Export necesar comandă')?.disabled).toBe(true);
    expect(button(html, 'Export tot')?.disabled).toBe(false);
  });

  it('R6: medicul vede totalul, tabelul pe specii și serviciile frecvente doar pentru speciile consultate', () => {
    const html = renderPage(StatisticiSpeciiPage, '/rapoarte/specii', 'medic', (client) =>
      client.setQueryData(raportKeys.specii(readPeriod(search())), specii),
    );
    expect(html).toContain('22 de consultații în perioadă.');
    expect(tableRows(html)).toEqual([
      [
        'Specie',
        'Pacienți activi',
        'Consultații',
        'Pacienți consultați',
        'Venit',
        'Venit mediu pe consultație',
      ],
      ['Câine', '40', '15', '12', '4.500,00 lei', '300,00 lei'],
      ['Pisică', '25', '6', '5', '1.250,50 lei', '208,42 lei'],
      ['Papagal', '3', '1', '1', '150,00 lei', '150,00 lei'],
      ['Iepure', '2', '0', '0', '0,00 lei', '—'],
    ]);
    expect(text(html)).toContain(
      '|Cele mai frecvente servicii|Câine|Consultație generală|(15)|Vaccinare|(9)|Pisică|Consultație generală|(6)|Papagal|Fără servicii înregistrate.|',
    );
    expect(count(html, '<ol')).toBe(2);
    expect(button(html, 'Export CSV')?.disabled).toBe(false);
  });
});

describe('Descărcări din rapoarte', () => {
  function stubDownloads() {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-10T22:30:00Z'));
    const link = { href: '', download: '', click: vi.fn(), remove: vi.fn() };
    const append = vi.fn();
    vi.stubGlobal('document', { createElement: vi.fn(() => link), body: { append } });
    const blobs: Blob[] = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation((value) => {
      if (value instanceof Blob) blobs.push(value);
      return `blob:vetcare/${blobs.length}`;
    });
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    return { link, append, blobs, revoke };
  }

  it('exportă CSV-ul ca <raport>_<AAAA-LL-ZZ>.csv, cu ziua de azi a clinicii, în UTF-8 cu BOM', async () => {
    const { link, append, blobs, revoke } = stubDownloads();
    exportCsv('rapeluri', rapeluriCsvColumns, rapeluri.items);
    expect(link).toMatchObject({ href: 'blob:vetcare/1', download: 'rapeluri_2026-11-11.csv' });
    expect(append).toHaveBeenCalledWith(link);
    expect(link.click).toHaveBeenCalledTimes(1);
    expect(link.remove).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith('blob:vetcare/1');
    expect(blobs[0].type).toBe('text/csv;charset=utf-8;');
    const bytes = new Uint8Array(await blobs[0].arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes)).toBe(
      buildCsv(rapeluriCsvColumns, rapeluri.items),
    );
    exportCsv('stoc_consum.csv', stocCsvColumns, []);
    expect(link.download).toBe('stoc_consum_2026-11-11.csv');
  });

  it('R1: „Export PDF” salvează fișa cu numele din Content-Disposition, altfel cu numele serverului', async () => {
    const { link, blobs, revoke } = stubDownloads();
    const pdf = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
    const get = vi
      .spyOn(api, 'get')
      .mockResolvedValueOnce({
        data: pdf,
        headers: {
          'content-disposition': `attachment; filename="Fisa-Tarus-2026-11-11.pdf"; filename*=UTF-8''Fisa-%C8%9A%C4%83ru%C8%99-2026-11-11.pdf`,
        },
      })
      .mockResolvedValueOnce({ data: pdf, headers: {} });
    await downloadFisaPdf(3, 'Țăruș');
    expect(get).toHaveBeenCalledWith('/rapoarte/fisa-pacient/3/pdf', { responseType: 'blob' });
    expect(link.download).toBe('Fisa-Țăruș-2026-11-11.pdf');
    await downloadFisaPdf(3, 'Rex');
    expect(link.download).toBe('Fisa-Rex-2026-11-11.pdf');
    expect(blobs).toEqual([pdf, pdf]);
    expect(link.click).toHaveBeenCalledTimes(2);
    expect(revoke).toHaveBeenCalledTimes(2);
  });
});

const ownerRef = { id: 7, nume: 'Popescu', prenume: 'Ion', telefon: '0722123456' };
const fisa = {
  animal: {
    id: 3,
    nume: 'Rex',
    specieId: 1,
    specie: 'Câine',
    rasa: 'Labrador',
    sex: 'M',
    dataNasterii: '2020-03-29',
    culoare: 'Negru',
    microcip: '642090000123456',
    sterilizat: true,
    activ: true,
    observatii: null,
    proprietarId: 7,
    proprietar: ownerRef,
    creatLa: '2026-01-05T10:00:00Z',
  },
  proprietar: {
    ...ownerRef,
    email: 'ion@exemplu.ro',
    adresa: 'Strada Clinicii 1, Cluj-Napoca',
    observatii: null,
    activ: true,
    creatLa: '2026-01-05T10:00:00Z',
    nrAnimale: 1,
  },
  sumar: {
    nrConsultatii: 3,
    ultimaConsultatie: '2026-11-11T07:30:00Z',
    ultimaGreutateKg: 31.5,
    urmatorulRapel: { vaccin: 'Rabisin', dataRapel: '2026-11-20' },
    nrProgramariViitoare: 1,
  },
  consultatii: [
    {
      id: 22,
      dataOra: '2026-11-11T07:30:00Z',
      medic: 'Popescu Ana',
      inchisa: false,
      greutateKg: 31.5,
      temperatura: null,
      anamneza: 'Șchiopătează de două zile.',
      diagnostic: null,
      recomandari: null,
      servicii: null,
      prescriptii: [],
    },
    {
      id: 21,
      dataOra: '2026-11-02T08:30:00Z',
      medic: 'Ionescu Mihai',
      inchisa: true,
      greutateKg: 30.8,
      temperatura: 38.6,
      anamneza: 'Tuse uscată de o săptămână.',
      diagnostic: 'Traheobronșită',
      recomandari: 'Repaus și control peste 7 zile.',
      servicii: 'Consultație generală, Nebulizare ×2',
      prescriptii: [
        meloxicam,
        {
          medicament: 'Amoxicilină 250 mg',
          cantitate: 14,
          unitate: 'buc',
          doza: '1 comprimat la 12 ore',
          durataZile: 7,
          instructiuni: null,
          eliberat: false,
        },
      ],
    },
    {
      id: 20,
      dataOra: '2025-11-02T09:00:00Z',
      medic: 'Popescu Ana',
      inchisa: true,
      greutateKg: null,
      temperatura: null,
      anamneza: null,
      diagnostic: 'Control anual',
      recomandari: null,
      servicii: 'Vaccinare',
      prescriptii: [],
    },
  ],
  vaccinari: [
    {
      id: 33,
      vaccin: 'Nobivac DHPPi',
      dataAdministrarii: '2026-11-02',
      dataRapel: '2027-11-02',
      serieLot: 'A123B',
      observatii: null,
      externa: false,
      stareRapel: 'valabil',
    },
    {
      id: 32,
      vaccin: 'Rabisin',
      dataAdministrarii: '2025-11-20',
      dataRapel: '2026-11-20',
      serieLot: null,
      observatii: 'Clinica Vet Plus',
      externa: true,
      stareRapel: 'curand',
    },
    {
      id: 31,
      vaccin: 'Nobivac DHPPi',
      dataAdministrarii: '2025-11-02',
      dataRapel: '2026-11-02',
      serieLot: 'Z9',
      observatii: null,
      externa: false,
      stareRapel: 'efectuat',
    },
    {
      id: 30,
      vaccin: 'Versican Plus L4',
      dataAdministrarii: '2024-10-15',
      dataRapel: null,
      serieLot: null,
      observatii: null,
      externa: false,
      stareRapel: 'fara',
    },
  ],
  evolutieGreutate: [
    { data: '2026-11-02', greutateKg: 30.8 },
    { data: '2026-11-11', greutateKg: 31.5 },
  ],
  programariViitoare: [
    {
      id: 41,
      animalId: 3,
      animal: { id: 3, nume: 'Rex', specie: 'Câine' },
      proprietar: ownerRef,
      medicId: 1,
      medic: { id: 1, nume: 'Popescu', prenume: 'Ana' },
      dataOra: '2026-11-25T08:00:00Z',
      dataOraSfarsit: '2026-11-25T08:30:00Z',
      durataMin: 30,
      motiv: 'Rapel Nobivac DHPPi',
      status: 'programata',
      consultatieId: null,
      creatDe: { id: 2, numeComplet: 'Maria Ionescu' },
      creatLa: '2026-11-03T09:00:00Z',
    },
  ],
} satisfies FisaPacientDto;

describe('R1 — ecranul fișei pacientului', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-11T08:00:00Z'));
  });

  const renderFisa = (role: Rol, query = '', data: FisaPacientDto = fisa) =>
    renderPage(
      AnimalDetailPage,
      `/animale/3${query ? `?${query}` : ''}`,
      role,
      (client) => client.setQueryData(raportKeys.fisa(3), data),
      '/animale/:id',
    );
  /** Acțiunile din antetul paginii și din cardul pacientului (înaintea taburilor). */
  const actions = (html: string) => buttons(html.slice(0, html.search(/<div[^>]*role="tablist"/)));
  const tabs = (html: string) => buttons(html).filter((item) => item.tab);
  const activeTab = (html: string) =>
    cell(
      /<button(?=[^>]*role="tab")(?=[^>]*aria-selected="true")[^>]*>([\s\S]*?)<\/button>/.exec(
        html,
      )?.[1] ?? '',
    );
  /** Mantine păstrează montate și panourile inactive (cu display:none); se citește doar cel activ. */
  const panel = (html: string) =>
    html
      .split(/(?=<div[^>]*role="tabpanel")/)
      .slice(1)
      .find((part) => !/^<div[^>]*display:none/.test(part)) ?? '';
  const enabled = (...labels: string[]) =>
    labels.map((label) => ({ label, disabled: false, tab: false }));

  it('R1: afișează vârsta, KPI-urile și istoricul medical complet, fără cereri suplimentare', () => {
    const get = vi.spyOn(api, 'get');
    const html = renderFisa('admin');
    expect(text(html)).toContain('|Vârstă:|6 ani și 7 luni (29.03.2020)|');
    expect(text(html)).toContain(
      '|Consultații|3|Ultima vizită|11.11.2026|azi|Ultima greutate|31,5 kg|Următorul rapel|20.11.2026|Rabisin|',
    );
    expect(kpiColor(html, 'Următorul rapel')).toBe('orange');
    expect(tabs(html).map((item) => item.label)).toEqual([
      'Istoric medical (3)',
      'Vaccinări (4)',
      'Greutate',
      'Programări (1)',
    ]);
    expect(activeTab(html)).toBe('Istoric medical (3)');
    expect(text(panel(html))).toBe(
      [
        '',
        'Fără diagnostic',
        '11.11.2026 09:30 · Popescu Ana',
        'Deschisă',
        'Greutate: 31,5 kg',
        'Deschide consultația',
        'Traheobronșită',
        '02.11.2026 10:30 · Ionescu Mihai',
        'Greutate: 30,8 kg · Temperatură: 38,6 °C',
        'Servicii:',
        'Consultație generală, Nebulizare ×2',
        'Prescripții:',
        'Meloxicam — 0,5 ml, 0,1 ml/kg pe zi, 5 zile (După masă)',
        'eliberat',
        'Amoxicilină 250 mg — 14 buc, 1 comprimat la 12 ore, 7 zile',
        'rețetă',
        'Recomandări:',
        'Repaus și control peste 7 zile.',
        'Deschide consultația',
        'Control anual',
        '02.11.2025 11:00 · Popescu Ana',
        'Servicii:',
        'Vaccinare',
        'Deschide consultația',
        '',
      ].join('|'),
    );
    expect(
      [...panel(html).matchAll(/href="(\/consultatii\/\d+)"/g)].map(([, href]) => href),
    ).toEqual(['/consultatii/22', '/consultatii/21', '/consultatii/20']);
    expect(get).not.toHaveBeenCalled();
  });

  it('R1: tabul Vaccinări arată rapelul, starea și sursa fiecărei vaccinări', () => {
    const html = renderFisa('receptie', 'tab=vaccinari');
    expect(activeTab(html)).toBe('Vaccinări (4)');
    expect(tableRows(panel(html))).toEqual([
      ['Vaccin', 'Data administrării', 'Rapel', 'Stare', 'Serie lot', 'Sursă'],
      ['Nobivac DHPPi', '02.11.2026', '02.11.2027', 'Valabil', 'A123B', 'Clinică'],
      ['Rabisin', '20.11.2025', '20.11.2026', 'Curând', '—', 'Externă'],
      ['Nobivac DHPPi', '02.11.2025', '02.11.2026', 'Efectuat', 'Z9', 'Clinică'],
      ['Versican Plus L4', '15.10.2024', '—', 'Fără rapel', '—', 'Clinică'],
    ]);
    expect(panel(html)).not.toContain('Deschide consultația');
  });

  it('R1: tabul Greutate desenează graficul de la două măsurători, altfel afișează mesajul gol', () => {
    const chart = renderFisa('medic', 'tab=greutate');
    expect(activeTab(chart)).toBe('Greutate');
    expect(panel(chart)).toContain('recharts-responsive-container');
    expect(panel(chart)).not.toContain('Nu există măsurători de greutate.');
    const single = renderFisa('medic', 'tab=greutate', {
      ...fisa,
      evolutieGreutate: fisa.evolutieGreutate.slice(1),
    });
    expect(text(panel(single))).toBe('|Nu există măsurători de greutate.|');
  });

  it('R1: tabul Programări listează programările viitoare; anularea apare doar pentru admin și recepție', () => {
    const header = ['Data și ora', 'Medic', 'Durată', 'Motiv', 'Status'];
    const row = [
      '25.11.2026 10:00',
      'Dr. Ana Popescu',
      '30 min',
      'Rapel Nobivac DHPPi',
      'Programată',
    ];
    for (const role of ['admin', 'receptie'] as const) {
      const html = panel(renderFisa(role, 'tab=programari'));
      expect(tableRows(html)).toEqual([
        [...header, 'Acțiuni'],
        [...row, 'Anulează'],
      ]);
      expect(button(html, 'Anulează')?.disabled).toBe(false);
    }
    const medic = renderFisa('medic', 'tab=programari');
    expect(activeTab(medic)).toBe('Programări (1)');
    expect(tableRows(panel(medic))).toEqual([header, row]);
  });

  it.each([
    [
      'admin',
      [
        'Editează',
        'Programare nouă',
        'Consultație de urgență',
        'Export PDF',
        'Dezactivează',
        'Șterge (fără istoric)',
      ],
    ],
    [
      'receptie',
      ['Editează', 'Programare nouă', 'Export PDF', 'Dezactivează', 'Șterge (fără istoric)'],
    ],
    ['medic', ['Consultație de urgență', 'Export PDF']],
  ] as const)('R1: %s vede doar acțiunile permise de rolul său', (role, expected) => {
    expect(actions(renderFisa(role))).toEqual(enabled(...expected));
    expect(
      button(panel(renderFisa(role, 'tab=vaccinari')), 'Adaugă vaccinare externă')?.disabled,
    ).toBe(false);
  });

  it('BR-06: animalul inactiv își păstrează fișa, dar nu primește programări, urgențe sau vaccinări noi', () => {
    const inactiveAnimal = { ...fisa, animal: { ...fisa.animal, activ: false } };
    const html = renderFisa('admin', '', inactiveAnimal);
    expect(count(html, '>Inactiv<')).toBe(1);
    expect(html).not.toContain('Proprietar inactiv');
    expect(actions(html)).toEqual([
      { label: 'Editează', disabled: false, tab: false },
      { label: 'Programare nouă', disabled: true, tab: false },
      { label: 'Consultație de urgență', disabled: true, tab: false },
      { label: 'Export PDF', disabled: false, tab: false },
      { label: 'Reactivează', disabled: false, tab: false },
      { label: 'Șterge (fără istoric)', disabled: false, tab: false },
    ]);
    expect(text(panel(html))).toContain('|Traheobronșită|02.11.2026 10:30 · Ionescu Mihai|');
    expect(text(html)).toContain('|Consultații|3|Ultima vizită|11.11.2026|');
    const vaccinari = panel(renderFisa('admin', 'tab=vaccinari', inactiveAnimal));
    expect(tableRows(vaccinari)).toHaveLength(5);
    expect(button(vaccinari, 'Adaugă vaccinare externă')?.disabled).toBe(true);
    expect(INACTIVE_PATIENT).toBe('Animalul sau proprietarul este inactiv.');
  });

  it('BR-06: cu proprietarul inactiv, fișa rămâne vizibilă, iar datele noi sunt blocate pentru fiecare rol', () => {
    const inactiveOwner = { ...fisa, proprietar: { ...fisa.proprietar, activ: false } };
    const receptie = renderFisa('receptie', '', inactiveOwner);
    expect(receptie).toContain('Proprietar inactiv');
    expect(count(receptie, '>Inactiv<')).toBe(0);
    expect(actions(receptie)).toEqual([
      { label: 'Editează', disabled: false, tab: false },
      { label: 'Programare nouă', disabled: true, tab: false },
      { label: 'Export PDF', disabled: false, tab: false },
      { label: 'Dezactivează', disabled: false, tab: false },
      { label: 'Șterge (fără istoric)', disabled: false, tab: false },
    ]);
    const medic = renderFisa('medic', '', inactiveOwner);
    expect(medic).toContain('Proprietar inactiv');
    expect(actions(medic)).toEqual([
      { label: 'Consultație de urgență', disabled: true, tab: false },
      { label: 'Export PDF', disabled: false, tab: false },
    ]);
    expect(text(medic)).toContain('|Istoric medical (3)|Vaccinări (4)|Greutate|Programări (1)|');
    const vaccinari = panel(renderFisa('medic', 'tab=vaccinari', inactiveOwner));
    expect(tableRows(vaccinari).map((row) => row[0])).toEqual([
      'Vaccin',
      'Nobivac DHPPi',
      'Rabisin',
      'Nobivac DHPPi',
      'Versican Plus L4',
    ]);
    expect(button(vaccinari, 'Adaugă vaccinare externă')?.disabled).toBe(true);
  });
});
