import { DataSource } from 'typeorm';
import { HealthService } from './health.service';

describe('HealthService', () => {
  it('verifică efectiv baza de date', async () => {
    const dataSource = new DataSource({ type: 'postgres' });
    const query = jest.spyOn(dataSource, 'query').mockResolvedValue([{ '?column?': 1 }]);
    await expect(new HealthService(dataSource).check()).resolves.toEqual({
      status: 'ok',
      db: 'ok',
    });
    expect(query).toHaveBeenCalledWith('SELECT 1');
  });
});
