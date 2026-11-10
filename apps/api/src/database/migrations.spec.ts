import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DataSource } from 'typeorm';
import { InitialSchema1794326400000 } from './migrations/1794326400000-InitialSchema';
import { ReportViews1794326400001 } from './migrations/1794326400001-ReportViews';

describe('Sursa de adevăr a migrărilor', () => {
  it('execută exact SQL-ul de referință, fără modificări de schemă implicite', async () => {
    const source = readFileSync(resolve(__dirname, '../../../../docs/schema.sql'), 'utf8');
    const marker =
      '-- =============================================================================\n-- VIEW-URI PENTRU RAPOARTE';
    const offset = source.indexOf(marker);
    expect(offset).toBeGreaterThan(0);
    const runner = new DataSource({ type: 'postgres' }).createQueryRunner();
    const query = jest.spyOn(runner, 'query').mockResolvedValue(undefined);
    await new InitialSchema1794326400000().up(runner);
    expect(query).toHaveBeenLastCalledWith(source.slice(0, offset));
    await new ReportViews1794326400001().up(runner);
    expect(query).toHaveBeenLastCalledWith(source.slice(offset));
  });
});
