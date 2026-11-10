import { DataSource } from 'typeorm';
import { Logger } from '@nestjs/common';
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

  it('semnalează și jurnalizează lipsa conexiunii', async () => {
    const dataSource = new DataSource({ type: 'postgres' });
    jest.spyOn(dataSource, 'query').mockRejectedValue(new Error('Conexiune indisponibilă'));
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    try {
      await expect(new HealthService(dataSource).check()).resolves.toEqual({
        status: 'ok',
        db: 'error',
      });
      expect(log).toHaveBeenCalledWith('Verificarea conexiunii la baza de date a eșuat.', 'Error');
    } finally {
      log.mockRestore();
    }
  });
});
