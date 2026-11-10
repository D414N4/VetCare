import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly dataSource: DataSource) {}

  async check(): Promise<{ status: 'ok'; db: 'ok' | 'error' }> {
    try {
      await this.dataSource.query('SELECT 1');
      return { status: 'ok', db: 'ok' };
    } catch (error: unknown) {
      this.logger.error(
        'Verificarea conexiunii la baza de date a eșuat.',
        error instanceof Error ? error.name : 'Eroare necunoscută',
      );
      return { status: 'ok', db: 'error' };
    }
  }
}
