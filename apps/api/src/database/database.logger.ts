import { Logger } from '@nestjs/common';
import { AbstractLogger, type LogLevel, type LogMessage } from 'typeorm';

export class DatabaseLogger extends AbstractLogger {
  private readonly logger = new Logger('PostgreSQL');

  constructor() {
    super(['error', 'warn']);
  }

  protected writeLog(level: LogLevel, messages: LogMessage | LogMessage[]): void {
    const entries = Array.isArray(messages) ? messages : [messages];
    if (
      level === 'error' ||
      entries.some((entry) => entry.type === 'query-error' || entry.type === 'error')
    ) {
      this.logger.error('Operație PostgreSQL eșuată.');
    } else if (level === 'warn') {
      this.logger.warn('Avertisment PostgreSQL.');
    }
  }
}
