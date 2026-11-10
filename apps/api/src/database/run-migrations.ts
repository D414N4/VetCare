import './pg-types';
import { Logger } from '@nestjs/common';
import { AppDataSource } from './data-source';

async function run() {
  await AppDataSource.initialize();
  try {
    await AppDataSource.runMigrations();
    if (process.env.SEED_ON_START === 'true') {
      const users: { count: number }[] = await AppDataSource.query(
        'SELECT count(*)::int AS count FROM utilizatori',
      );
      if (users[0].count === 0) {
        const { seed } = await import('./seed/seed');
        await seed(AppDataSource);
      }
    }
  } finally {
    await AppDataSource.destroy();
  }
}

void run().catch((error: unknown) => {
  Logger.error(error instanceof Error ? error.message : 'Migrarea bazei a eșuat.', 'Migrări');
  process.exitCode = 1;
});
