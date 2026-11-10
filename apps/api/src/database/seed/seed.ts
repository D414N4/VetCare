import '../pg-types';
import { Logger } from '@nestjs/common';
import type { DataSource, EntityManager, EntityTarget, ObjectLiteral } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { Animal } from '../../modules/animale/animal.entity';
import { Consultatie } from '../../modules/consultatii/consultatie.entity';
import { Prescriptie } from '../../modules/consultatii/prescriptie.entity';
import { ServiciuPrestat } from '../../modules/consultatii/serviciu-prestat.entity';
import { Factura } from '../../modules/facturi/factura.entity';
import { Medic } from '../../modules/medici/medic.entity';
import { Medicament } from '../../modules/medicamente/medicament.entity';
import { Programare } from '../../modules/programari/programare.entity';
import { Proprietar } from '../../modules/proprietari/proprietar.entity';
import { Serviciu } from '../../modules/servicii/serviciu.entity';
import { Specie } from '../../modules/specii/specie.entity';
import { Utilizator } from '../../modules/utilizatori/utilizator.entity';
import { Vaccinare } from '../../modules/vaccinari/vaccinare.entity';
import { DEMO_ACCOUNTS } from './data/catalogs';
import { generateSeedData } from './generate';
import { verifySeed } from './verification';

const logger = new Logger('DatabaseSeed');
export const NONEMPTY_DATABASE_MESSAGE = 'Baza de date conține deja date. Folosiți pnpm db:reset.';
export const INSERT_BATCH_SIZE = 500;
const TABLES = [
  'medici',
  'utilizatori',
  'proprietari',
  'specii',
  'animale',
  'servicii',
  'medicamente',
  'programari',
  'consultatii',
  'servicii_prestate',
  'prescriptii',
  'vaccinari',
  'facturi',
] as const;

export async function insertRows<T extends ObjectLiteral>(
  manager: EntityManager,
  target: EntityTarget<T>,
  rows: QueryDeepPartialEntity<T>[],
): Promise<void> {
  for (let offset = 0; offset < rows.length; offset += INSERT_BATCH_SIZE) {
    await manager
      .createQueryBuilder()
      .insert()
      .into(target)
      .values(rows.slice(offset, offset + INSERT_BATCH_SIZE))
      .updateEntity(false)
      .execute();
  }
}

export async function seed(dataSource: DataSource): Promise<void> {
  const started = performance.now();
  const verification = await dataSource.transaction(async (manager) => {
    await manager.query(`LOCK TABLE ${TABLES.join(', ')} IN SHARE ROW EXCLUSIVE MODE`);
    const [existing] = await manager.query<{ hasData: boolean }[]>(`
      SELECT EXISTS (${TABLES.map((table) => `SELECT 1 FROM ${table}`).join(' UNION ALL ')}) AS "hasData"
    `);
    if (!existing || typeof existing.hasData !== 'boolean') {
      throw new Error('Verificarea bazei de date nu a întors un rezultat valid.');
    }
    if (existing.hasData) {
      throw new Error(NONEMPTY_DATABASE_MESSAGE);
    }
    const data = await generateSeedData();
    await insertRows(manager, Medic, data.medici);
    await insertRows(manager, Utilizator, data.utilizatori);
    await insertRows(manager, Proprietar, data.proprietari);
    await insertRows(manager, Specie, data.specii);
    await insertRows(manager, Animal, data.animale);
    await insertRows(manager, Serviciu, data.servicii);
    await insertRows(
      manager,
      Medicament,
      data.medicamente.map((medicine) => ({ ...medicine, stocCurent: 0 })),
    );
    await insertRows(manager, Programare, data.programari);
    await insertRows(manager, Consultatie, data.consultatii);
    await insertRows(manager, ServiciuPrestat, data.serviciiPrestate);
    await insertRows(manager, Prescriptie, data.prescriptii);
    await insertRows(manager, Vaccinare, data.vaccinari);
    await insertRows(manager, Factura, data.facturi);

    await manager.query(
      `UPDATE medicamente m SET stoc_curent = stock.cantitate
       FROM (VALUES ${data.medicamente.map((_, index) => `($${index * 2 + 1}::int, $${index * 2 + 2}::numeric)`).join(', ')})
         AS stock(id, cantitate) WHERE m.id = stock.id`,
      data.medicamente.flatMap((medicine) => [medicine.id, medicine.stocCurent]),
    );
    const result = await verifySeed(manager);
    const counts = [
      data.medici.length,
      data.utilizatori.length,
      data.proprietari.length,
      data.specii.length,
      data.animale.length,
      data.servicii.length,
      data.medicamente.length,
      data.programari.length,
      data.consultatii.length,
      data.serviciiPrestate.length,
      data.prescriptii.length,
      data.vaccinari.length,
      data.facturi.length,
    ];
    await manager.query(
      `SELECT setval(pg_get_serial_sequence(tabela, 'id'), maxim, true)
       FROM (VALUES ${TABLES.map((table, index) => `('${table}', $${index + 1}::bigint)`).join(', ')})
         AS identities(tabela, maxim)`,
      counts,
    );
    await manager.query(`SELECT setval('facturi_numar_seq', $1::bigint, true)`, [
      data.facturi.length,
    ]);
    if (performance.now() - started >= 30_000) {
      throw new Error('Generarea seed-ului a depășit limita de 30 de secunde.');
    }
    return result;
  });
  logger.log(
    `Seed verificat în ${((performance.now() - started) / 1000).toFixed(2)} s.\n${TABLES.map(
      (table) => {
        const key = table === 'servicii_prestate' ? 'serviciiPrestate' : table;
        return `${table}: ${verification[key]}`;
      },
    ).join('\n')}\nConturi demo:\n${DEMO_ACCOUNTS.map(
      ([email, password, role, , , active]) =>
        `${email} / ${password} (${role}${active ? '' : ', inactiv'})`,
    ).join('\n')}`,
  );
}

async function runSeedCli(): Promise<void> {
  const { AppDataSource } = await import('../data-source');
  try {
    await AppDataSource.initialize();
    await seed(AppDataSource);
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

if (require.main === module) {
  void runSeedCli().catch((error: unknown) => {
    logger.error(
      error instanceof Error ? error.message : String(error),
      error instanceof Error ? error.stack : undefined,
    );
    process.exitCode = 1;
  });
}
