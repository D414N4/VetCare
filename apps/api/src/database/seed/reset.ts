import '../pg-types';
import { Logger } from '@nestjs/common';
import type { DataSource } from 'typeorm';

const logger = new Logger('DatabaseReset');
export const PRODUCTION_RESET_MESSAGE =
  'Resetarea bazei de date este interzisă în mediul production.';

export function assertResetAllowed(): void {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(PRODUCTION_RESET_MESSAGE);
  }
}

export async function reset(dataSource: DataSource): Promise<void> {
  assertResetAllowed();
  try {
    await dataSource.initialize();
    await dataSource.transaction(async (manager) => {
      await manager.query('DROP SCHEMA public CASCADE');
      await manager.query('CREATE SCHEMA public');
    });
    logger.log('Schema public a fost recreată. Rulați migrările și seed-ul.');
  } finally {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  }
}

async function runResetCli(): Promise<void> {
  assertResetAllowed();
  const { AppDataSource } = await import('../data-source');
  await reset(AppDataSource);
}

if (require.main === module) {
  void runResetCli().catch((error: unknown) => {
    logger.error(
      error instanceof Error ? error.message : String(error),
      error instanceof Error ? error.stack : undefined,
    );
    process.exitCode = 1;
  });
}
