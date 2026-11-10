import type { DataSource, EntityManager } from 'typeorm';
import type { IsolationLevel } from 'typeorm/driver/types/IsolationLevel';

export function mockTransactions(dataSource: DataSource): void {
  jest
    .spyOn(dataSource, 'transaction')
    .mockImplementation(
      async <T>(
        isolationOrRun: IsolationLevel | ((manager: EntityManager) => Promise<T>),
        run?: (manager: EntityManager) => Promise<T>,
      ): Promise<T> => {
        const callback = typeof isolationOrRun === 'function' ? isolationOrRun : run;
        if (!callback) throw new Error('Callback de tranzacție lipsă în test.');
        return callback(dataSource.manager);
      },
    );
}
