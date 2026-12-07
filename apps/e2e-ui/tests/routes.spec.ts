import { expect, test, type Page } from '@playwright/test';
import { ACCOUNTS, login, type Rol } from '../support/accounts';
import { watchPage } from '../support/console';
import { horizontalOverflow } from '../support/layout';
import { resolvePath, ROUTES, type RouteIds } from '../support/routes';

const ROLES: Rol[] = ['admin', 'receptie', 'medic'];
const WIDTHS = [1280, 768, 375] as const;
const ids: RouteIds = { consultatie: 1, proprietar: 1, animal: 1, factura: 1 };

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.mantine-Skeleton-root[data-visible="true"]')).toHaveCount(0);
  await expect(page.getByRole('main')).toBeVisible();
}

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

for (const rol of ROLES) {
  test.describe(`rolul ${rol}`, () => {
    for (const route of ROUTES) {
      const allowed = route.roles.includes(rol);
      test(`${route.path} — ${allowed ? route.name : 'Acces interzis'}`, async ({ page }) => {
        const problems = watchPage(page);
        await login(page, rol);
        const path = resolvePath(route.path, ids);
        for (const width of WIDTHS) {
          await page.setViewportSize({ width, height: 900 });
          await page.goto(path);
          await settle(page);
          if (allowed) {
            await expect(page.getByText('Nu aveți acces la această pagină.')).toHaveCount(0);
            await expect(page.getByText('Pagina nu a fost găsită.')).toHaveCount(0);
          } else {
            await expect(page.getByText('Nu aveți acces la această pagină.')).toBeVisible();
          }
          const overflow = await horizontalOverflow(page);
          expect.soft(overflow.page, `derulare orizontală a paginii la ${width}px`).toBe(0);
          if (width >= 768) {
            expect.soft(overflow.containers, `tabele derulate la ${width}px`).toEqual([]);
          }
        }
        expect(problems.serverErrors).toEqual([]);
        expect(problems.console).toEqual([]);
      });
    }
  });
}
