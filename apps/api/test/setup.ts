import '../src/database/pg-types';
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import type { Server } from 'node:http';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hash } from 'bcrypt';
import { DataSource } from 'typeorm';
import { DatabaseExceptionFilter } from '../src/common/filters/database-exception.filter';
import { createValidationPipe } from '../src/common/validation';
import { typeormOptions } from '../src/database/typeorm.config';

export function validateTestDatabase(url: string | undefined, nodeEnv?: string): string {
  if (nodeEnv === 'production') throw new Error('Testele e2e sunt interzise în producție.');
  if (!url) throw new Error('DATABASE_URL_TEST este obligatorie pentru testele e2e.');
  if (!URL.canParse(url)) throw new Error('DATABASE_URL_TEST nu este o adresă PostgreSQL validă.');
  const parsed = new URL(url);
  if (
    !['postgres:', 'postgresql:'].includes(parsed.protocol) ||
    parsed.pathname !== '/vetcare_test'
  ) {
    throw new Error('Testele e2e pot reseta exclusiv baza vetcare_test.');
  }
  return url;
}

export async function createTestApp(): Promise<INestApplication<Server>> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Testele e2e sunt interzise în producție.');
  }
  const envFile = resolve(__dirname, '../.env');
  const fileEnv: Record<string, string | undefined> = existsSync(envFile)
    ? parseEnv(readFileSync(envFile, 'utf8'))
    : {};
  process.env.DATABASE_URL = validateTestDatabase(
    process.env.DATABASE_URL_TEST ?? fileEnv.DATABASE_URL_TEST,
    process.env.NODE_ENV,
  );
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = randomUUID();
  process.env.SEED_ON_START = 'false';
  const source = new DataSource(typeormOptions());
  try {
    await source.initialize();
    await source.query('DROP SCHEMA public CASCADE');
    await source.query('CREATE SCHEMA public');
    await source.runMigrations();
    const [adminHash, receptionHash, doctorHash] = await Promise.all([
      hash('Admin123!', 10),
      hash('Receptie123!', 10),
      hash('Medic123!', 10),
    ]);
    await source.transaction(async (manager) => {
      await manager.query("INSERT INTO medici (nume,prenume) VALUES ('Test','Medic')");
      await manager.query(
        `INSERT INTO utilizatori (email,parola_hash,nume_complet,rol,medic_id) VALUES
         ('admin@vetcare.test',$1,'Administrator Test','admin',NULL),
         ('receptie@vetcare.test',$2,'Recepție Test','receptie',NULL),
         ('medic@vetcare.test',$3,'Medic Test','medic',1)`,
        [adminHash, receptionHash, doctorHash],
      );
      await manager.query(
        "INSERT INTO proprietari (nume,prenume,telefon) VALUES ('Test','Proprietar','0700000000')",
      );
      await manager.query("INSERT INTO specii (denumire) VALUES ('Câine'),('Pisică')");
      await manager.query(
        `INSERT INTO animale (proprietar_id,specie_id,nume,sex,data_nasterii)
         VALUES (1,1,'Rex Test','M','2020-03-29')`,
      );
      await manager.query(
        `INSERT INTO servicii (denumire,categorie,pret,durata_min) VALUES
         ('Consultație Test','consultatie',100,30),('Vaccinare Test','vaccinare',30,15)`,
      );
      await manager.query(
        `INSERT INTO medicamente (denumire,unitate_masura,pret_unitar,stoc_curent,stoc_minim,este_vaccin)
         VALUES ('Meloxicam Test','ml',20.15,10,2,false),('Vaccin Test','doză',40,5,1,true)`,
      );
    });
  } finally {
    if (source.isInitialized) await source.destroy();
  }
  const { AppModule } = await import('../src/app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = module.createNestApplication<INestApplication<Server>>({ logger: false });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new DatabaseExceptionFilter());
  try {
    await app.listen(0, '127.0.0.1');
    return app;
  } catch (error) {
    await app.close();
    throw error;
  }
}
