import { expect, test, type Page, type Request } from '@playwright/test';
import { ACCOUNTS, login } from '../support/accounts';
import { watchPage } from '../support/console';

/**
 * Revizia formularelor (docs/UI.md §7): validare în frontend fără cereri,
 * erori API pe câmpuri + notificare + buton `loading`, conflict 409 real,
 * confirmări la acțiuni distructive și notificări la succes.
 */

interface FormCase {
  path: string;
  open: string;
  submit: string;
}

const FORMS: FormCase[] = [
  { path: '/proprietari', open: 'Adaugă proprietar', submit: 'Salvează' },
  { path: '/animale', open: 'Adaugă animal', submit: 'Salvează' },
  { path: '/medici', open: 'Adaugă medic', submit: 'Salvează' },
  { path: '/servicii', open: 'Adaugă serviciu', submit: 'Salvează' },
  { path: '/medicamente', open: 'Adaugă medicament', submit: 'Salvează' },
  { path: '/administrare/utilizatori', open: 'Adaugă utilizator', submit: 'Salvează' },
  { path: '/administrare/specii', open: 'Adaugă specie', submit: 'Salvează' },
  { path: '/programari', open: 'Programare nouă', submit: 'Salvează' },
  { path: '/vaccinari', open: 'Adaugă vaccinare externă', submit: 'Adaugă' },
  { path: '/consultatii', open: 'Consultație de urgență', submit: 'Începe consultația' },
];

const dialog = (page: Page) => page.getByRole('dialog').last();

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.mantine-Skeleton-root[data-visible="true"]')).toHaveCount(0);
}

async function openForm(page: Page, form: FormCase): Promise<void> {
  await page.goto(form.path);
  await settle(page);
  await page.getByRole('main').getByRole('button', { name: form.open }).first().click();
  await expect(dialog(page)).toBeVisible();
}

test.describe('validare în frontend (admin)', () => {
  for (const form of FORMS) {
    test(`${form.path} — „${form.open}” gol arată erorile pe câmpuri, fără cerere`, async ({
      page,
    }) => {
      const problems = watchPage(page);
      await login(page, 'admin');
      await openForm(page, form);
      const writes: Request[] = [];
      page.on('request', (request) => {
        if (request.url().includes('/api/') && request.method() !== 'GET') writes.push(request);
      });
      const submit = dialog(page).getByRole('button', { name: form.submit, exact: true });
      if (await submit.isDisabled()) {
        // Formularul programării ține „Salvează” inactiv până la completarea câmpurilor.
        await expect(submit).toBeDisabled();
      } else {
        await submit.click();
        await expect(dialog(page).locator('.mantine-InputWrapper-error').first()).toBeVisible();
      }
      expect(writes).toEqual([]);
      expect(problems.console).toEqual([]);
    });
  }
});

test('/proprietari — eroarea 400 a API-ului ajunge pe câmp, cu notificare și buton `loading`', async ({
  page,
}) => {
  await login(page, 'admin');
  await openForm(page, FORMS[0]);
  await page.route('**/api/proprietari', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.fulfill({
      status: 400,
      contentType: 'application/json',
      body: JSON.stringify({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Datele trimise nu sunt valide.',
        errors: { telefon: 'Telefonul trebuie să fie un număr românesc valid.' },
      }),
    });
  });
  const form = dialog(page);
  await form.getByRole('textbox', { name: 'Nume', exact: true }).fill('Revizie');
  await form.getByRole('textbox', { name: 'Prenume', exact: true }).fill('Interfață');
  await form.getByRole('textbox', { name: 'Telefon', exact: true }).fill('0722000111');
  const submit = form.getByRole('button', { name: 'Salvează', exact: true });
  await submit.click();
  await expect(submit).toHaveAttribute('data-loading', 'true');
  await expect(form.getByText('Telefonul trebuie să fie un număr românesc valid.')).toBeVisible();
  await expect(page.locator('.mantine-Notification-root')).toContainText(
    'Datele trimise nu sunt valide.',
  );
  await expect(submit).not.toHaveAttribute('data-loading', 'true');
});

test('/administrare/specii — conflictul 409 real afișează mesajul API', async ({ page }) => {
  const problems = watchPage(page);
  await login(page, 'admin');
  await openForm(page, { path: '/administrare/specii', open: 'Adaugă specie', submit: '' });
  await dialog(page).getByRole('textbox', { name: 'Denumire', exact: true }).fill('Câine');
  await dialog(page).getByRole('button', { name: 'Salvează', exact: true }).click();
  await expect(page.locator('.mantine-Notification-root')).toContainText(
    'Există deja o înregistrare cu această denumire.',
  );
  expect(problems.serverErrors).toEqual([]);
});

test('/administrare/specii — adăugare și ștergere cu confirmare și notificări', async ({
  page,
}) => {
  const name = `Specie revizie ${Date.now() % 100_000}`;
  await login(page, 'admin');
  await openForm(page, { path: '/administrare/specii', open: 'Adaugă specie', submit: '' });
  await dialog(page).getByRole('textbox', { name: 'Denumire', exact: true }).fill(name);
  await dialog(page).getByRole('button', { name: 'Salvează', exact: true }).click();
  await expect(page.locator('.mantine-Notification-root').last()).toContainText(
    'Specia a fost salvată.',
  );
  const row = page.getByRole('row', { name: new RegExp(name) });
  await row.getByRole('button', { name: 'Șterge' }).click();
  await expect(dialog(page)).toContainText(`Ștergeți definitiv specia „${name}”?`);
  await dialog(page).getByRole('button', { name: 'Șterge', exact: true }).click();
  await expect(page.locator('.mantine-Notification-root').last()).toContainText(
    'Specia a fost ștearsă.',
  );
  await expect(row).toHaveCount(0);
});

test.describe('confirmări la acțiunile distructive (admin)', () => {
  test('detaliul proprietarului — „Dezactivează” cere confirmare și se poate renunța', async ({
    page,
    request,
  }) => {
    const token = (
      (await (
        await request.post('/api/auth/login', {
          data: { email: ACCOUNTS.admin.email, parola: ACCOUNTS.admin.parola },
        })
      ).json()) as { accessToken: string }
    ).accessToken;
    const list = (await (
      await request.get('/api/proprietari?pageSize=1&activ=true', {
        headers: { Authorization: `Bearer ${token}` },
      })
    ).json()) as { items: { id: number }[] };
    await login(page, 'admin');
    await page.goto(`/proprietari/${list.items[0].id}`);
    await settle(page);
    await page.getByRole('main').getByRole('button', { name: 'Dezactivează' }).first().click();
    await expect(dialog(page)).toBeVisible();
    await dialog(page).getByRole('button', { name: 'Anulează', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(
      page.getByRole('main').getByRole('button', { name: 'Dezactivează' }).first(),
    ).toBeVisible();
  });

  test('detaliul facturii — „Anulează factura” cere motiv obligatoriu', async ({
    page,
    request,
  }) => {
    const token = (
      (await (
        await request.post('/api/auth/login', {
          data: { email: ACCOUNTS.admin.email, parola: ACCOUNTS.admin.parola },
        })
      ).json()) as { accessToken: string }
    ).accessToken;
    const list = (await (
      await request.get('/api/facturi?pageSize=1&status=platita', {
        headers: { Authorization: `Bearer ${token}` },
      })
    ).json()) as { items: { id: number }[] };
    await login(page, 'admin');
    await page.goto(`/facturi/${list.items[0].id}`);
    await settle(page);
    await page.getByRole('main').getByRole('button', { name: 'Anulează factura' }).click();
    await expect(dialog(page)).toContainText(
      'După anulare, consultația poate fi redeschisă și refacturată.',
    );
    await expect(dialog(page).getByRole('textbox', { name: 'Motiv' })).toBeVisible();
    await dialog(page).getByRole('button', { name: 'Anulează', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});
