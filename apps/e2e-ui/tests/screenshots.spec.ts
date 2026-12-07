import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { ACCOUNTS, login, type Rol } from '../support/accounts';
import { ApiClient } from '../support/api';
import { clinicDay, nextWorkingDay, withDb } from '../support/db';

/**
 * Capturile pentru documentație (docs/capturi/): date de seed, temă luminoasă,
 * 1440×900 cu deviceScaleFactor 2. Rulați după `pnpm db:reset` și scenariul §9.3
 * (consultația cu servicii, prescripții și vaccinare vine din scenariu).
 */

const OUT = fileURLToPath(new URL('../../../docs/capturi/', import.meta.url));
const PDFJS = join(
  dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json')),
  'build',
);
const MEDIC_ID = 1;

test.use({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
  colorScheme: 'light',
});
test.describe.configure({ mode: 'serial' });

interface Ids {
  proprietar: number;
  animal: number;
  consultatie: number;
  factura: number;
}
const ids: Ids = { proprietar: 0, animal: 0, consultatie: 0, factura: 0 };

test.beforeAll(async () => {
  mkdirSync(OUT, { recursive: true });
  await withDb(async (client) => {
    const one = async (sql: string): Promise<number> => {
      const { rows } = await client.query<{ id: number }>(sql);
      if (rows.length === 0) throw new Error(`Nu există date pentru captură: ${sql}`);
      return rows[0].id;
    };
    ids.consultatie = await one(
      `SELECT c.id FROM consultatii c
        WHERE EXISTS (SELECT 1 FROM servicii_prestate s WHERE s.consultatie_id = c.id)
          AND EXISTS (SELECT 1 FROM prescriptii p WHERE p.consultatie_id = c.id)
          AND EXISTS (SELECT 1 FROM vaccinari v WHERE v.consultatie_id = c.id)
        ORDER BY c.data_ora DESC LIMIT 1`,
    );
    ids.animal = await one(
      `SELECT animal_id AS id FROM consultatii GROUP BY animal_id
        ORDER BY count(*) DESC, animal_id LIMIT 1`,
    );
    ids.proprietar = await one(`SELECT proprietar_id AS id FROM animale WHERE id = ${ids.animal}`);
    ids.factura = await one(
      `SELECT f.id FROM facturi f JOIN servicii_prestate s ON s.consultatie_id = f.consultatie_id
        WHERE f.status = 'platita' GROUP BY f.id ORDER BY count(*) DESC, f.id DESC LIMIT 1`,
    );
  });
});

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.mantine-Skeleton-root[data-visible="true"]')).toHaveCount(0);
  // Graficele Recharts se animă din JavaScript (~1,5 s), deci nu le oprește `animations: 'disabled'`.
  const charts = await page.locator('.recharts-wrapper').count();
  await page.waitForTimeout(charts > 0 ? 2000 : 400);
}

async function shot(page: Page, name: string, fullPage = false): Promise<void> {
  await settle(page);
  await page.screenshot({ path: join(OUT, `${name}.png`), fullPage, animations: 'disabled' });
}

async function visit(page: Page, path: string, name: string, fullPage = false): Promise<void> {
  await page.goto(path);
  await shot(page, name, fullPage);
}

async function openAndShot(page: Page, path: string, button: string, name: string): Promise<void> {
  await page.goto(path);
  await settle(page);
  await page.getByRole('main').getByRole('button', { name: button }).first().click();
  await expect(page.getByRole('dialog').last()).toBeVisible();
  await shot(page, name);
  await page.keyboard.press('Escape');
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

async function downloadPdf(request: APIRequestContext, rol: Rol, path: string): Promise<Buffer> {
  const login = await request.post('/api/auth/login', {
    data: { email: ACCOUNTS[rol].email, parola: ACCOUNTS[rol].parola },
  });
  const { accessToken } = (await login.json()) as { accessToken: string };
  const response = await request.get(`/api${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  expect(response.headers()['content-type']).toContain('application/pdf');
  return response.body();
}

/** Randează prima pagină a PDF-ului cu pdf.js în Chromium și salvează canvas-ul ca PNG. */
async function pdfFirstPage(page: Page, pdf: Buffer, name: string): Promise<void> {
  await page.route('http://pdf.local/**', async (route) => {
    const file = new URL(route.request().url()).pathname.slice(1);
    if (file === 'document.pdf') {
      await route.fulfill({ body: pdf, contentType: 'application/pdf' });
    } else if (file === 'index.html') {
      await route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><body style="margin:0;background:#fff"><canvas id="c"></canvas></body>',
      });
    } else {
      await route.fulfill({
        body: readFileSync(join(PDFJS, file)),
        contentType: 'text/javascript',
      });
    }
  });
  await page.goto('http://pdf.local/index.html');
  await page.evaluate(async () => {
    const pdfjs = (await import('http://pdf.local/pdf.mjs' as string)) as {
      GlobalWorkerOptions: { workerSrc: string };
      getDocument: (src: { url: string }) => {
        promise: Promise<{
          getPage: (n: number) => Promise<{
            getViewport: (o: { scale: number }) => { width: number; height: number };
            render: (o: { canvas: HTMLCanvasElement; viewport: unknown }) => {
              promise: Promise<void>;
            };
          }>;
        }>;
      };
    };
    pdfjs.GlobalWorkerOptions.workerSrc = 'http://pdf.local/pdf.worker.mjs';
    const document_ = await pdfjs.getDocument({ url: 'http://pdf.local/document.pdf' }).promise;
    const first = await document_.getPage(1);
    const viewport = first.getViewport({ scale: 1.5 });
    const canvas = document.getElementById('c') as HTMLCanvasElement;
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await first.render({ canvas, viewport }).promise;
  });
  await page.locator('#c').screenshot({ path: join(OUT, `${name}.png`) });
  await page.unroute('http://pdf.local/**');
}

test('autentificare și tablourile de bord', async ({ page }) => {
  await visit(page, '/login', '00-login');
  for (const rol of ['admin', 'receptie', 'medic'] as const) {
    await login(page, rol);
    await shot(page, `01-tablou-de-bord-${rol}`);
    await page.evaluate(() => window.localStorage.clear());
  }
});

test('machetele M1–M10', async ({ page }) => {
  await login(page, 'admin');
  await visit(page, '/proprietari', 'M1-proprietari-lista');
  await openAndShot(page, '/proprietari', 'Adaugă proprietar', 'M1-proprietari-adaugare');
  await visit(page, `/proprietari/${ids.proprietar}`, 'M1-proprietar-detaliu');
  await visit(page, '/animale', 'M2-animale-lista');
  await openAndShot(page, '/animale', 'Adaugă animal', 'M2-animale-adaugare');
  await visit(page, '/medici', 'M3-medici');
  await visit(page, '/servicii', 'M4-servicii');
  await visit(page, '/medicamente', 'M5-medicamente-lista');
  await openAndShot(page, '/medicamente', 'Adaugă medicament', 'M5-medicamente-adaugare');
  await visit(page, '/programari', 'M6-programari-calendar');
  await openAndShot(page, '/programari', 'Programare nouă', 'M6-programari-adaugare');
  await visit(page, '/consultatii', 'M7-consultatii-lista');
  await visit(page, '/vaccinari', 'M8-vaccinari');
  await visit(page, '/facturi', 'M9-facturi-lista');
  await visit(page, `/facturi/${ids.factura}`, 'M9-factura-detaliu', true);
  await visit(page, '/administrare/utilizatori', 'M10-utilizatori');
  await visit(page, '/administrare/specii', 'M10-specii');
});

test('M7 consultația completată (medic)', async ({ page }) => {
  await login(page, 'medic');
  await page.goto(`/consultatii/${ids.consultatie}`);
  await expect(page.getByText('Purevax', { exact: false }).first()).toBeVisible();
  await shot(page, 'M7-consultatie', true);
});

test('rapoartele R1–R6', async ({ page }) => {
  await login(page, 'admin');
  await visit(page, `/animale/${ids.animal}`, 'R1-fisa-pacientului');
  await visit(page, '/rapoarte/rapeluri', 'R2-rapeluri');
  await visit(page, '/rapoarte/incasari', 'R3-incasari');
  await visit(page, '/rapoarte/ocupare', 'R4-ocupare');
  await visit(page, '/rapoarte/stoc', 'R5-stoc');
  await visit(page, '/rapoarte/specii', 'R6-specii');
});

test('PDF-urile: factura și fișa pacientului', async ({ page, request }) => {
  await pdfFirstPage(
    page,
    await downloadPdf(request, 'receptie', `/facturi/${ids.factura}/pdf`),
    'PDF-factura',
  );
  await pdfFirstPage(
    page,
    await downloadPdf(request, 'medic', `/rapoarte/fisa-pacient/${ids.animal}/pdf`),
    'PDF-fisa-pacientului',
  );
});

test('erori: validare și programare suprapusă', async ({ page, request }) => {
  await login(page, 'receptie');
  await page.goto('/proprietari');
  await settle(page);
  await page.getByRole('main').getByRole('button', { name: 'Adaugă proprietar' }).first().click();
  const drawer = page.getByRole('dialog', { name: 'Adaugă proprietar' });
  await drawer.getByRole('textbox', { name: 'Nume', exact: true }).fill('Ionescu');
  await drawer.getByRole('textbox', { name: 'Telefon' }).fill('12');
  await drawer.getByRole('textbox', { name: 'Email' }).fill('ionescu@');
  await drawer.getByRole('button', { name: 'Salvează' }).click();
  await expect(drawer.locator('.mantine-InputWrapper-error').first()).toBeVisible();
  await shot(page, 'E1-eroare-validare');
  await page.keyboard.press('Escape');

  const api = await ApiClient.login(request, 'receptie');
  const day = nextWorkingDay(clinicDay());
  await page.goto(`/animale/${ids.animal}`);
  await settle(page);
  await page.getByRole('button', { name: 'Programare nouă' }).click();
  await choose(page, 'Medic', 'Dr. Ana Popescu');
  await pickDate(page, day);
  const slots = await api.get<{ start: string }[]>(
    `/programari/intervale-libere?medicId=${MEDIC_ID}&data=${day}&durataMin=30`,
  );
  expect(slots.length).toBeGreaterThan(0);
  await choose(page, 'Ora', /^\d\d:\d\d$/);
  await page.getByRole('dialog').getByRole('textbox', { name: 'Motiv' }).fill('Control');
  await page.keyboard.press('Tab');
  const other = await api.get<{ items: { id: number }[] }>(`/animale?pageSize=2&activ=true`);
  const otherId = other.items.find((item) => item.id !== ids.animal)?.id ?? other.items[0].id;
  const conflict = await api.post<{ id: number }>('/programari', {
    animalId: otherId,
    medicId: MEDIC_ID,
    dataOra: slots[0].start,
    durataMin: 30,
    motiv: 'Ocupă intervalul pentru captura de suprapunere',
  });
  expect(conflict.status).toBe(201);
  try {
    await page.getByRole('dialog').getByRole('button', { name: 'Salvează' }).click();
    await expect(
      page.getByText('Medicul are deja o programare în intervalul ales.').first(),
    ).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(OUT, 'E2-programare-suprapusa.png') });
  } finally {
    await api.post(`/programari/${conflict.body.id}/anuleaza`, {});
  }
});
