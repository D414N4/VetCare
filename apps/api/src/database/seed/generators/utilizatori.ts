import { hash } from 'bcrypt';
import { clinicTime, pick, type SeedContext } from '../context';
import { DEMO_ACCOUNTS } from '../data/catalogs';
import type { UtilizatorSeed } from '../types';

async function passwordHash(context: SeedContext, password: string): Promise<string> {
  const alphabet = './ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.split('');
  const salt = Array.from({ length: 21 }, () => pick(context, alphabet)).join('');
  const suffix = pick(context, ['.', 'O', 'e', 'u']);
  return hash(password, `$2b$10$${salt}${suffix}`);
}

export async function generateUsers(context: SeedContext): Promise<UtilizatorSeed[]> {
  const hashes = new Map<string, string>();
  for (const [, password] of DEMO_ACCOUNTS) {
    if (!hashes.has(password)) {
      hashes.set(password, await passwordHash(context, password));
    }
  }
  return DEMO_ACCOUNTS.map(([email, password, rol, numeComplet, medicId, activ], index) => ({
    id: index + 1,
    email,
    parolaHash: hashes.get(password)!,
    numeComplet,
    rol,
    medicId,
    activ,
    creatLa: clinicTime(context.startDay, 0),
  }));
}
