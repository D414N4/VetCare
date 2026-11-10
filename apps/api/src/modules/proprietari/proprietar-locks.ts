import type { EntityManager } from 'typeorm';
import { Proprietar } from './proprietar.entity';

// All patient writes (including F5 appointments) lock owners by ID before locking the animal.
export async function lockProprietari(
  manager: EntityManager,
  ids: number[],
): Promise<Map<number, Proprietar>> {
  const owners = new Map<number, Proprietar>();
  for (const id of [...new Set(ids)].sort((a, b) => a - b)) {
    const owner = await manager.getRepository(Proprietar).findOne({
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (owner) owners.set(id, owner);
  }
  return owners;
}
