import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS, login, type Rol } from '../support/accounts';
import { watchPage } from '../support/console';
import { resolvePath, ROUTES, type RouteIds } from '../support/routes';

/**
 * Revizia UI din docs/UI.md §7, automatizată pe fiecare pagină din §3.6:
 * schelet, stare de eroare cu „Reîncearcă”, stare goală, filtre în URL și
 * butoanele de scriere pe roluri. Rulează doar citiri; cererile API sunt
 * întârziate sau înlocuite cu 500 numai în browser.
 */

const ROLES: Rol[] = ['admin', 'receptie', 'medic'];
const ids: RouteIds = { consultatie: 1, proprietar: 1, animal: 1, factura: 1 };
const NO_MATCH = 'zzqxwv';

interface EmptyCase {
  /** Sufixul URL care produce un rezultat gol (când pagina nu are căutare). */
  query?: string;
  text: string | RegExp;
}

/** Pagini cu căutare (`ListToolbar`) sau cu filtre în URL care dau o listă goală. */
const EMPTY: Record<string, EmptyCase> = {
  '/proprietari': { text: 'Nu există proprietari pentru criteriile selectate.' },
  '/animale': { text: 'Nu există animale pentru criteriile selectate.' },
  '/consultatii': { text: 'Nu există consultații pentru criteriile selectate.' },
  '/vaccinari': { text: 'Nu există vaccinări pentru criteriile selectate.' },
  '/facturi': { text: 'Nu există facturi pentru criteriile selectate.' },
  '/medici': { text: 'Nu există medici pentru criteriile selectate.' },
  '/servicii': { text: 'Nu există servicii pentru criteriile selectate.' },
  '/medicamente': { text: 'Nu există medicamente pentru criteriile selectate.' },
  '/administrare/utilizatori': { text: /Nu există utilizatori/ },
  '/administrare/specii': { text: /Nu există specii/ },
  '/rapoarte/rapeluri': {
    query: '?zile=1&includeRestante=false&medicamentId=12',
    text: 'Nu există rapeluri pentru filtrele alese.',
  },
  '/rapoarte/incasari': {
    query: '?de=2001-01-01&pana=2001-01-31',
    text: 'Nu există date pentru perioada aleasă.',
  },
  '/rapoarte/specii': {
    query: '?de=2001-01-01&pana=2001-01-31',
    text: 'Nu există consultații în perioada aleasă.',
  },
};

/** Butonul principal de scriere al paginii și rolurile care îl văd (docs/UI.md §5). */
const WRITE: Record<string, { label: string; roles: Rol[] }> = {
  '/': { label: 'Programare nouă', roles: ['admin', 'receptie'] },
  '/programari': { label: 'Programare nouă', roles: ['admin', 'receptie'] },
  '/proprietari': { label: 'Adaugă proprietar', roles: ['admin', 'receptie'] },
  '/proprietari/:proprietar': { label: 'Adaugă animal', roles: ['admin', 'receptie'] },
  '/animale': { label: 'Adaugă animal', roles: ['admin', 'receptie'] },
  '/animale/:animal': { label: 'Consultație de urgență', roles: ['admin', 'medic'] },
  '/consultatii': { label: 'Consultație de urgență', roles: ['admin', 'medic'] },
  '/vaccinari': { label: 'Adaugă vaccinare externă', roles: ['admin', 'receptie', 'medic'] },
  '/facturi/:factura': { label: 'Anulează factura', roles: ['admin'] },
  '/medici': { label: 'Adaugă medic', roles: ['admin'] },
  '/servicii': { label: 'Adaugă serviciu', roles: ['admin'] },
  '/medicamente': { label: 'Adaugă medicament', roles: ['admin'] },
  '/administrare/utilizatori': { label: 'Adaugă utilizator', roles: ['admin'] },
  '/administrare/specii': { label: 'Adaugă specie', roles: ['admin'] },
};

const skeletons = (page: Page) => page.locator('.mantine-Skeleton-root[data-visible="true"]');

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await expect(skeletons(page)).toHaveCount(0);
}

/** Cererile de date ale paginii (fără autentificare). */
const isDataRequest = (url: URL) =>
  url.pathname.startsWith('/api/') && !url.pathname.startsWith('/api/auth/');

test.beforeAll(async ({ request }) => {
  const response = await request.post('/api/auth/login', {
    data: { email: ACCOUNTS.admin.email, parola: ACCOUNTS.admin.parola },
  });
  const { accessToken } = (await response.json()) as { accessToken: string };
  const headers = { Authorization: `Bearer ${accessToken}` };
  const first = async (path: string) => {
    const list = (await (await request.get(`/api${path}`, { headers })).json()) as {
      items: { id: number }[];
    };
    return list.items[0].id;
  };
  ids.proprietar = await first('/proprietari?pageSize=1');
  ids.animal = await first('/animale?pageSize=1');
  ids.consultatie = await first('/consultatii?pageSize=1&inchisa=true');
  ids.factura = await first('/facturi?pageSize=1&status=platita');
});

const PAGES = ROUTES.filter((route) => route.path !== '/profil');

test.describe('stări de încărcare și eroare (admin)', () => {
  for (const route of PAGES) {
    test(`${route.path} — schelet, eroare cu „Reîncearcă”, revenire`, async ({ page }) => {
      await login(page, 'admin');
      const path = resolvePath(route.path, ids);

      await page.route(isDataRequest, async (request) => {
        await new Promise((resolve) => setTimeout(resolve, 1_500));
        await request.fallback();
      });
      await page.goto(path);
      await expect(skeletons(page).first()).toBeVisible();
      await settle(page);
      await page.unrouteAll({ behavior: 'wait' });

      let failing = true;
      await page.route(isDataRequest, async (request) => {
        if (failing && request.request().method() === 'GET') {
          await request.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({
              statusCode: 500,
              error: 'Internal Server Error',
              message: 'A apărut o eroare neașteptată.',
            }),
          });
        } else {
          await request.fallback();
        }
      });
      await page.goto(path);
      const retry = page.getByRole('button', { name: 'Reîncearcă' }).first();
      await expect(retry).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('alert').first()).toContainText('A apărut o eroare neașteptată.');

      failing = false;
      // Fiecare zonă cu eroare are propriul „Reîncearcă”; butonul dispare chiar în timpul clicului.
      const retries = page.getByRole('button', { name: 'Reîncearcă' });
      await expect(async () => {
        if ((await retries.count()) > 0) {
          await retries
            .first()
            .click({ timeout: 2_000 })
            .catch(() => undefined);
        }
        await expect(retries).toHaveCount(0, { timeout: 2_000 });
      }).toPass({ timeout: 20_000 });
      await page.unrouteAll({ behavior: 'wait' });
    });
  }
});

test.describe('stare goală și filtre păstrate în URL (admin)', () => {
  for (const [path, empty] of Object.entries(EMPTY)) {
    test(`${path} — „${String(empty.text)}”`, async ({ page }) => {
      const problems = watchPage(page);
      await login(page, 'admin');
      if (empty.query) {
        await page.goto(path + empty.query);
        await settle(page);
        await expect(page.getByText(empty.text).first()).toBeVisible();
        await page.reload();
        await settle(page);
        expect(new URL(page.url()).search).toBe(empty.query);
        await expect(page.getByText(empty.text).first()).toBeVisible();
      } else {
        await page.goto(path);
        await settle(page);
        await page.getByRole('textbox', { name: 'Căutare' }).fill(NO_MATCH);
        await expect(page).toHaveURL(new RegExp(`=${NO_MATCH}`));
        await settle(page);
        await expect(page.getByText(empty.text).first()).toBeVisible();
        await page.reload();
        await settle(page);
        await expect(page.getByRole('textbox', { name: 'Căutare' })).toHaveValue(NO_MATCH);
        await expect(page.getByText(empty.text).first()).toBeVisible();
        await page.goBack();
        await settle(page);
        await expect(page.getByRole('textbox', { name: 'Căutare' })).toHaveValue('');
      }
      expect(problems.serverErrors).toEqual([]);
      expect(problems.console).toEqual([]);
    });
  }
});

for (const rol of ROLES) {
  test.describe(`butoanele de scriere pentru rolul ${rol}`, () => {
    for (const [routePath, write] of Object.entries(WRITE)) {
      const route = ROUTES.find((item) => item.path === routePath);
      if (!route?.roles.includes(rol)) continue;
      const visible = write.roles.includes(rol);
      test(`${routePath} — „${write.label}” ${visible ? 'vizibil' : 'ascuns'}`, async ({
        page,
      }) => {
        await login(page, rol);
        await page.goto(resolvePath(routePath, ids));
        await settle(page);
        const button = page.getByRole('main').getByRole('button', { name: write.label });
        if (visible) await expect(button.first()).toBeVisible();
        else await expect(button).toHaveCount(0);
      });
    }
  });
}
