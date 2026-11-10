import type { DataSource } from 'typeorm';
import { PRODUCTION_RESET_MESSAGE, reset } from './reset';

describe('Resetarea protejată a bazei de date', () => {
  const originalEnvironment = process.env.NODE_ENV;

  afterEach(() => {
    if (originalEnvironment === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalEnvironment;
    }
  });

  it('refuză production înainte de initialize sau de orice interogare', async () => {
    process.env.NODE_ENV = 'production';
    const dataSource = {
      initialize: jest.fn(),
      query: jest.fn(),
      transaction: jest.fn(),
      destroy: jest.fn(),
    };
    await expect(reset(dataSource as unknown as DataSource)).rejects.toThrow(
      PRODUCTION_RESET_MESSAGE,
    );
    expect(dataSource.initialize).not.toHaveBeenCalled();
    expect(dataSource.query).not.toHaveBeenCalled();
    expect(dataSource.transaction).not.toHaveBeenCalled();
    expect(dataSource.destroy).not.toHaveBeenCalled();
  });

  it('recreează public în tranzacție și închide conexiunea', async () => {
    process.env.NODE_ENV = 'test';
    const manager = { query: jest.fn().mockResolvedValue([]) };
    const dataSource = {
      initialize: jest.fn().mockResolvedValue(undefined),
      isInitialized: true,
      transaction: jest.fn(async (callback: (value: typeof manager) => Promise<void>) =>
        callback(manager),
      ),
      destroy: jest.fn().mockResolvedValue(undefined),
    };
    await reset(dataSource as unknown as DataSource);
    expect(dataSource.initialize).toHaveBeenCalledTimes(1);
    expect(manager.query.mock.calls).toEqual([
      ['DROP SCHEMA public CASCADE'],
      ['CREATE SCHEMA public'],
    ]);
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(dataSource.destroy).toHaveBeenCalledTimes(1);
  });

  it('distruge conexiunea chiar dacă resetarea eșuează', async () => {
    process.env.NODE_ENV = 'test';
    const dataSource = {
      initialize: jest.fn().mockResolvedValue(undefined),
      isInitialized: true,
      transaction: jest.fn().mockRejectedValue(new Error('Reset eșuat')),
      destroy: jest.fn().mockResolvedValue(undefined),
    };
    await expect(reset(dataSource as unknown as DataSource)).rejects.toThrow('Reset eșuat');
    expect(dataSource.destroy).toHaveBeenCalledTimes(1);
  });
});
