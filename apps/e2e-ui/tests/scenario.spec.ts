import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { expect, test, type Download, type Page } from '@playwright/test';
import { login } from '../support/accounts';
import { ApiClient } from '../support/api';
import { watchPage, type PageProblems } from '../support/console';
import { clinicDay, insertPastAppointmentToday, nextWorkingDay } from '../support/db';

/**
 * Scenariul de demo din docs/BRIEF.md §9.3, pașii 1–9, prin interfață.
 * Necesită datele de seed proaspete (`pnpm db:reset`): microcipul lui Tigrișor trebuie să fie liber.
 * În afara programului clinicii, pasul 3 se scurtcircuitează (docs/DECIZII.md, F9).
 */
test.describe.configure({ mode: 'serial' });

const MICROCIP = '642093100000777';
const MEDIC_ID = 1;
const MEDIC = 'Dr. Ana Popescu';
const PUREVAX = 5;
const MELOXICAM = 12;
const money = (value: number) =>
  `${new Intl.NumberFormat('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)} lei`;

interface Medicament {
  id: number;
  stocCurent: number;
}
interface Paged<T> {
  items: T[];
  total: number;
}
interface IncasariDto {
  sumar: { totalIncasat: number; nrFacturi: number };
}

const state = {
  today: clinicDay(),
  variant: '' as 'azi, prin interfață' | 'scurtcircuit în afara programului',
  animalId: 0,
  programareId: 0,
  consultatieId: 0,
  facturaId: 0,
  facturaTotal: 0,
  stocInainte: { vaccin: 0, meloxicam: 0 },
  incasariInainte: { totalIncasat: 0, nrFacturi: 0 },
};

let problems: PageProblems;
test.beforeEach(({ page }) => {
  problems = watchPage(page);
});
test.afterEach(() => {
  // Refuzul suprapunerii (pasul 3) este un 409 așteptat, raportat de browser în consolă.
  const expected = /Failed to load resource: the server responded with a status of 409/;
  expect(
    problems.console.filter((message) => !expected.test(message)),
    'erori în consolă',
  ).toEqual([]);
  expect(problems.serverErrors, 'răspunsuri 5xx').toEqual([]);
});

async function notified(page: Page, message: string | RegExp): Promise<void> {
  await expect(
    page.locator('.mantine-Notification-root').filter({ hasText: message }),
  ).toBeVisible();
}

async function choose(page: Page, label: string, option: string | RegExp): Promise<void> {
  await page.getByRole('dialog').last().getByRole('textbox', { name: label, exact: true }).click();
  await page.getByRole('option', { name: option }).first().click();
}

async function pickDate(page: Page, day: string): Promise<void> {
  const label = new Intl.DateTimeFormat('ro-RO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${day}T12:00:00Z`));
  await page.getByRole('dialog').getByRole('button', { name: 'Data' }).click();
  const next = page.locator('button[data-direction="next"]');
  await expect(next).toBeVisible();
  const target = page.locator(`button[aria-label="${label}" i]:not([data-outside])`);
  if (!(await target.isVisible())) await next.click();
  await target.click();
}

async function pdfOf(download: Download): Promise<Buffer> {
  const path = await download.path();
  return readFile(path);
}

async function stock(api: ApiClient, id: number): Promise<number> {
  return (await api.get<Medicament>(`/medicamente/${id}`)).stocCurent;
}

test('Pasul 1: recepția vede programările de azi și rapelurile', async ({ page, request }) => {
  const api = await ApiClient.login(request, 'receptie');
  const existing = await api.get<Paged<unknown>>(`/animale?search=${MICROCIP}`);
  expect(existing.total, 'microcipul există deja: rulați `pnpm db:reset` înainte').toBe(0);
  const admin = await ApiClient.login(request, 'admin');
  state.stocInainte = {
    vaccin: await stock(admin, PUREVAX),
    meloxicam: await stock(admin, MELOXICAM),
  };
  await login(page, 'receptie');
  await expect(page.getByRole('heading', { name: 'Programările de azi' })).toBeVisible();
  await expect(page.getByText('Rapeluri în 7 zile')).toBeVisible();
});

test('Pasul 2: adaugă proprietarul Marin Ioana și pisica Tigrișor', async ({ page }) => {
  await login(page, 'receptie');
  await page.goto('/proprietari');
  await page.getByRole('button', { name: 'Adaugă proprietar' }).first().click();
  const drawer = page.getByRole('dialog', { name: 'Adaugă proprietar' });
  await drawer.getByRole('textbox', { name: 'Nume', exact: true }).fill('Marin');
  await drawer.getByRole('textbox', { name: 'Prenume' }).fill('Ioana');
  await drawer.getByRole('textbox', { name: 'Telefon' }).fill('0722 123 456');
  await drawer.getByRole('button', { name: 'Salvează' }).click();
  await notified(page, 'Proprietarul a fost salvat.');
  await page.goto('/proprietari?search=0722123456');
  await page.getByRole('link', { name: 'Marin Ioana' }).click();
  await expect(page.getByRole('heading', { name: 'Marin Ioana' })).toBeVisible();

  await page.getByRole('button', { name: 'Adaugă animal' }).click();
  const animal = page.getByRole('dialog', { name: 'Adaugă animal' });
  await animal.getByRole('textbox', { name: 'Nume', exact: true }).fill('Tigrișor');
  await choose(page, 'Specie', 'Pisică');
  await animal.getByRole('textbox', { name: 'Microcip' }).fill(MICROCIP);
  await animal.getByRole('button', { name: 'Salvează' }).click();
  await notified(page, 'Animalul a fost salvat.');
  await page.getByRole('link', { name: 'Tigrișor' }).click();
  await expect(page).toHaveURL(/\/animale\/\d+/);
  state.animalId = Number(new URL(page.url()).pathname.split('/').pop());
});

test('Pasul 3: programează la primul interval liber și refuză suprapunerea', async ({
  page,
  request,
}) => {
  const api = await ApiClient.login(request, 'receptie');
  const slotsToday = await api.get<{ start: string }[]>(
    `/programari/intervale-libere?medicId=${MEDIC_ID}&data=${state.today}&durataMin=30`,
  );
  await login(page, 'receptie');
  await page.goto(`/animale/${state.animalId}`);

  if (slotsToday.length > 0) {
    state.variant = 'azi, prin interfață';
    await page.getByRole('button', { name: 'Programare nouă' }).click();
    await choose(page, 'Medic', MEDIC);
    await choose(page, 'Ora', /^\d\d:\d\d$/);
    await page.getByRole('dialog').getByRole('textbox', { name: 'Motiv' }).fill('Consultație');
    await page.keyboard.press('Tab');
    await page.getByRole('dialog').getByRole('button', { name: 'Salvează' }).click();
    await notified(page, 'Programarea a fost salvată.');
    const created = await api.get<{ id: number; animalId: number; dataOra: string }[]>(
      `/programari?de=${state.today}&pana=${state.today}&animalId=${state.animalId}`,
    );
    expect(created).toHaveLength(1);
    expect(created[0].dataOra).toBe(slotsToday[0].start);
    state.programareId = created[0].id;
  } else {
    state.variant = 'scurtcircuit în afara programului';
    const inserted = await insertPastAppointmentToday(state.animalId, MEDIC_ID);
    state.programareId = inserted.id;
  }

  // Suprapunerea: alt animal ocupă intervalul ales în formular chiar înainte de salvare.
  const overlapDay =
    state.variant === 'azi, prin interfață' ? state.today : nextWorkingDay(state.today);
  await page.goto(`/animale/${state.animalId}`);
  await page.getByRole('button', { name: 'Programare nouă' }).click();
  await choose(page, 'Medic', MEDIC);
  if (overlapDay !== state.today) await pickDate(page, overlapDay);
  const slots = await api.get<{ start: string }[]>(
    `/programari/intervale-libere?medicId=${MEDIC_ID}&data=${overlapDay}&durataMin=30`,
  );
  expect(slots.length).toBeGreaterThan(0);
  await choose(page, 'Ora', /^\d\d:\d\d$/);
  await page.getByRole('dialog').getByRole('textbox', { name: 'Motiv' }).fill('Control');
  await page.keyboard.press('Tab');
  const other = await api.get<Paged<{ id: number }>>('/animale?pageSize=1&activ=true');
  const conflict = await api.post<{ id: number }>('/programari', {
    animalId: other.items[0].id,
    medicId: MEDIC_ID,
    dataOra: slots[0].start,
    durataMin: 30,
    motiv: 'Ocupă intervalul pentru testul de suprapunere',
  });
  expect(conflict.status).toBe(201);
  await page.getByRole('dialog').getByRole('button', { name: 'Salvează' }).click();
  await expect(
    page.getByText('Medicul are deja o programare în intervalul ales.').first(),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  const cancelled = await api.post<unknown>(`/programari/${conflict.body.id}/anuleaza`, {});
  expect(cancelled.status).toBe(200);
});

test('Pasul 4 (și 7): medicul completează și închide consultația', async ({ page, request }) => {
  await login(page, 'medic');
  await page.getByRole('row').filter({ hasText: 'Tigrișor' }).click();
  await page.getByRole('button', { name: 'Începe consultația' }).click();
  await expect(page).toHaveURL(/\/consultatii\/\d+/);
  state.consultatieId = Number(new URL(page.url()).pathname.split('/').pop());

  await page.getByRole('textbox', { name: 'Greutate (kg)' }).fill('4');
  await page.getByRole('textbox', { name: /^Temperatură/ }).fill('38');
  await page
    .getByRole('textbox', { name: 'Diagnostic', exact: true })
    .fill('Animal sănătos, vaccinare anuală.');
  await page.getByRole('button', { name: 'Salvează' }).first().click();

  for (const service of [/^Consultație generală —/, /^Vaccinare —/]) {
    await page.getByRole('textbox', { name: 'Serviciu', exact: true }).click();
    await page.getByRole('option', { name: service }).click();
    await page.getByRole('button', { name: 'Adaugă', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Serviciu', exact: true })).toHaveValue('');
  }

  await page.getByRole('button', { name: 'Adaugă vaccinare' }).click();
  await choose(page, 'Vaccin', /^Purevax RCPCh/);
  await page.getByRole('dialog').getByRole('button', { name: '+1 an' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Adaugă', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'Adaugă prescripție' }).click();
  await choose(page, 'Medicament', /^Meloxicam/);
  await page.getByRole('dialog').getByRole('textbox', { name: 'Cantitate' }).fill('5');
  await page.getByRole('dialog').getByRole('textbox', { name: 'Doză' }).fill('0,1 ml/kg pe zi');
  await page.keyboard.press('Tab');
  await page.getByRole('dialog').getByRole('button', { name: 'Adaugă', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Pasul 7, înainte de închidere (BR-23 interzice liniile noi pe o consultație închisă).
  await page.getByRole('button', { name: 'Adaugă prescripție' }).click();
  await choose(page, 'Medicament', /^Meloxicam/);
  const quantity = page.getByRole('dialog').getByRole('textbox', { name: 'Cantitate' });
  await quantity.fill('900');
  await page.getByRole('dialog').getByRole('textbox', { name: 'Doză' }).fill('1 ml pe zi');
  await page.keyboard.press('Tab');
  await quantity.press('Enter');
  await expect(
    page.getByRole('dialog').getByText(/^Stoc insuficient pentru Meloxicam/),
  ).toBeVisible();
  const api = await ApiClient.login(request, 'medic');
  const overStock = await api.post<{ message: string }>(
    `/consultatii/${state.consultatieId}/prescriptii`,
    { medicamentId: MELOXICAM, cantitate: 900, doza: '1 ml pe zi', eliberat: true },
  );
  expect(overStock.status).toBe(409);
  expect(overStock.body.message).toMatch(/^Stoc insuficient/);
  await page.getByRole('dialog').getByRole('button', { name: 'Anulează' }).click();
  await page.getByRole('button', { name: 'Închide fără salvare' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'Închide consultația' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Închide consultația' }).click();
  await notified(page, 'Consultația a fost închisă.');
  const dto = await api.get<{
    inchisa: boolean;
    servicii: unknown[];
    prescriptii: unknown[];
    vaccinari: { dataRapel: string | null }[];
    totaluri: { total: number };
  }>(`/consultatii/${state.consultatieId}`);
  expect(dto.inchisa).toBe(true);
  expect(dto.servicii).toHaveLength(2);
  expect(dto.prescriptii).toHaveLength(1);
  expect(dto.vaccinari).toHaveLength(1);
  expect(dto.vaccinari[0].dataRapel?.slice(0, 4)).toBe(String(Number(state.today.slice(0, 4)) + 1));
  state.facturaTotal = dto.totaluri.total;
});

test('Pasul 5: recepția emite factura, încasează cu cardul și descarcă PDF-ul', async ({
  page,
  request,
}) => {
  const admin = await ApiClient.login(request, 'admin');
  state.incasariInainte = (
    await admin.get<IncasariDto>(`/rapoarte/incasari?de=${state.today}&pana=${state.today}`)
  ).sumar;
  await login(page, 'receptie');
  await page.goto(`/consultatii/${state.consultatieId}`);
  await page.getByRole('button', { name: 'Emite factura' }).click();
  await notified(page, /^Factura .+ a fost emisă\.$/);
  await expect(page).toHaveURL(/\/facturi\/\d+/);
  state.facturaId = Number(new URL(page.url()).pathname.split('/').pop());
  await expect(page.getByText(money(state.facturaTotal)).first()).toBeVisible();

  await page.getByRole('button', { name: 'Încasează' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Card', { exact: true }).click();
  await expect(dialog.getByText(money(state.facturaTotal))).toBeVisible();
  await dialog.getByRole('button', { name: 'Încasează' }).click();
  await notified(page, 'Factura a fost încasată.');
  await expect(page.getByText('Plătită').first()).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Descarcă PDF' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.pdf$/);
  const pdf = await pdfOf(download);
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
});

test('Pasul 6: stocul vaccinului și al Meloxicamului a scăzut', async ({ page, request }) => {
  const admin = await ApiClient.login(request, 'admin');
  const vaccin = await stock(admin, PUREVAX);
  const meloxicam = await stock(admin, MELOXICAM);
  expect(vaccin).toBe(state.stocInainte.vaccin - 1);
  expect(meloxicam).toBe(state.stocInainte.meloxicam - 5);
  await login(page, 'receptie');
  const quantity = (value: number) =>
    new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 2 }).format(value);
  await page.goto('/medicamente?search=Purevax');
  await expect(page.getByRole('row').filter({ hasText: 'Purevax RCPCh' })).toContainText(
    `${quantity(vaccin)} doză`,
  );
  await page.goto('/medicamente?search=Meloxicam');
  await expect(page.getByRole('row').filter({ hasText: 'Meloxicam' })).toContainText(
    `${quantity(meloxicam)} ml`,
  );
});

test('Pasul 8: adminul vede rapoartele și exportă fișa lui Tigrișor', async ({ page }) => {
  await login(page, 'admin');
  await page.goto(`/rapoarte/incasari?de=${state.today}&pana=${state.today}`);
  const total = state.incasariInainte.totalIncasat + state.facturaTotal;
  await expect(page.getByText(money(total)).first()).toBeVisible();
  await expect(page.getByText('Facturi plătite').locator('..').locator('..')).toContainText(
    String(state.incasariInainte.nrFacturi + 1),
  );

  await page.goto('/rapoarte/rapeluri');
  await expect(page.getByRole('main').getByRole('row').nth(1)).toBeVisible();
  await page.goto('/rapoarte/stoc?stareStoc=critic');
  await expect(page.getByRole('main').getByRole('row').nth(1)).toBeVisible();
  await expect(page.getByText('Critic').first()).toBeVisible();
  await page.goto('/rapoarte/ocupare');
  await expect(page.locator('.recharts-surface').first()).toBeVisible();
  await page.goto('/rapoarte/specii');
  await expect(page.locator('.recharts-surface').first()).toBeVisible();

  await page.goto(`/animale/${state.animalId}`);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export PDF' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/Tigri.*\.pdf$/i);
  expect((await pdfOf(download)).subarray(0, 5).toString()).toBe('%PDF-');
});

test('Pasul 9: adminul anulează factura, medicul redeschide consultația', async ({
  page,
  browser,
}) => {
  await login(page, 'admin');
  await page.goto(`/facturi/${state.facturaId}`);
  await page.getByRole('button', { name: 'Anulează factura' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Motiv' }).fill('Date de facturare greșite');
  await page.keyboard.press('Tab');
  await dialog.getByRole('button', { name: 'Anulează factura' }).click();
  await notified(page, 'Factura a fost anulată.');
  await expect(page.getByText('Motiv: Date de facturare greșite')).toBeVisible();

  const context = await browser.newContext();
  const medic = await context.newPage();
  const medicProblems = watchPage(medic);
  await login(medic, 'medic');
  await medic.goto(`/consultatii/${state.consultatieId}`);
  await medic.getByRole('button', { name: 'Redeschide consultația' }).click();
  await medic.getByRole('dialog').getByRole('button', { name: 'Redeschide' }).click();
  await notified(medic, 'Consultația a fost redeschisă.');
  await expect(medic.getByRole('button', { name: 'Închide consultația' })).toBeVisible();
  await context.close();
  expect(medicProblems.console).toEqual([]);
  expect(medicProblems.serverErrors).toEqual([]);
  const run = {
    varianta: state.variant,
    rulatLa: new Date().toISOString(),
    baseURL: test.info().project.use.baseURL,
  };
  test.info().annotations.push({ type: 'varianta', description: JSON.stringify(run) });
  await mkdir('../../.tmp/e2e-ui', { recursive: true });
  await writeFile('../../.tmp/e2e-ui/scenariu-ultima-rulare.json', JSON.stringify(run, null, 2));
});
