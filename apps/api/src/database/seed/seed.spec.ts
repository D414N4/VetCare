import type { DataSource, EntityManager } from 'typeorm';
import { generateSeedData } from './generate';
import { INSERT_BATCH_SIZE, NONEMPTY_DATABASE_MESSAGE, insertRows, seed } from './seed';
import type { SeedData } from './types';
import { SEED_LIMITS, SEED_VERIFICATION_SQL } from './verification';
import type { SeedVerification } from './verification';

jest.mock('./generate', () => ({ generateSeedData: jest.fn() }));

describe('Persistența seed-ului', () => {
  beforeEach(() => jest.clearAllMocks());

  it('inserează exclusiv loturi de maximum 500 prin insert().values()', async () => {
    class Example {
      id: number;
    }
    const builder = {
      insert: jest.fn().mockReturnThis(),
      into: jest.fn().mockReturnThis(),
      values: jest.fn().mockReturnThis(),
      updateEntity: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({}),
    };
    const manager = { createQueryBuilder: jest.fn().mockReturnValue(builder) };
    const rows = Array.from({ length: 1203 }, (_, index) => ({ id: index + 1 }));
    await insertRows(manager as unknown as EntityManager, Example, rows);
    expect(INSERT_BATCH_SIZE).toBe(500);
    expect(builder.values.mock.calls.map(([batch]) => batch.length)).toEqual([500, 500, 203]);
    expect(builder.insert).toHaveBeenCalledTimes(3);
    expect(builder.execute).toHaveBeenCalledTimes(3);
  });

  it('refuză orice tabelă negoală cu mesajul exact înainte de generare', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ hasData: true }]);
    const manager = { query };
    const dataSource = {
      transaction: jest.fn(async (callback: (value: typeof manager) => Promise<void>) =>
        callback(manager),
      ),
    };
    await expect(seed(dataSource as unknown as DataSource)).rejects.toThrow(
      NONEMPTY_DATABASE_MESSAGE,
    );
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledTimes(2);
    expect(query.mock.calls[1][0]).toContain('SELECT 1 FROM vaccinari');
    expect(generateSeedData).not.toHaveBeenCalled();
  });

  it('refuză un rezultat SQL invalid fără să presupună că baza este goală', async () => {
    const manager = { query: jest.fn().mockResolvedValue([]) };
    const dataSource = {
      transaction: jest.fn(async (callback: (value: typeof manager) => Promise<void>) =>
        callback(manager),
      ),
    };
    await expect(seed(dataSource as unknown as DataSource)).rejects.toThrow(
      'Verificarea bazei de date nu a întors un rezultat valid.',
    );
    expect(generateSeedData).not.toHaveBeenCalled();
  });

  it('refuză finalizarea tranzacției când verificarea SQL depășește un interval', async () => {
    const emptyData: SeedData = {
      medici: [],
      utilizatori: [],
      proprietari: [],
      specii: [],
      animale: [],
      servicii: [],
      medicamente: [],
      programari: [],
      consultatii: [],
      serviciiPrestate: [],
      prescriptii: [],
      vaccinari: [],
      facturi: [],
    };
    const snapshot = {
      ...Object.fromEntries(SEED_LIMITS.map((limit) => [limit.metric, limit.min])),
      animale: 419,
      ziLucratoare: true,
    } as SeedVerification;
    jest.mocked(generateSeedData).mockResolvedValueOnce(emptyData);
    const manager = {
      query: jest.fn(async (sql: string) => {
        if (sql === SEED_VERIFICATION_SQL) {
          return [snapshot];
        }
        return sql.includes('"hasData"') ? [{ hasData: false }] : [];
      }),
    };
    const dataSource = {
      transaction: jest.fn(async (callback: (value: typeof manager) => Promise<void>) =>
        callback(manager),
      ),
    };
    await expect(seed(dataSource as unknown as DataSource)).rejects.toThrow('animale: 419');
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
  });
});
