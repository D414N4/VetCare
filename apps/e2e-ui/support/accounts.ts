import type { Page } from '@playwright/test';

export type Rol = 'admin' | 'receptie' | 'medic';

export const ACCOUNTS: Record<Rol, { email: string; parola: string; nume: string }> = {
  admin: { email: 'admin@vetcare.ro', parola: 'Admin123!', nume: 'Administrator' },
  receptie: { email: 'receptie@vetcare.ro', parola: 'Receptie123!', nume: 'Recepție' },
  medic: { email: 'ana.popescu@vetcare.ro', parola: 'Medic123!', nume: 'Popescu Ana' },
};

export async function login(page: Page, rol: Rol): Promise<void> {
  const account = ACCOUNTS[rol];
  await page.goto('/login');
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Parolă').fill(account.parola);
  await page.getByRole('button', { name: 'Intră în cont' }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

export async function logout(page: Page): Promise<void> {
  await page.evaluate(() => window.localStorage.clear());
  await page.goto('/login');
}
