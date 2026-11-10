import { Logger } from '@nestjs/common';
import { DatabaseLogger } from './database.logger';

describe('Jurnalizarea PostgreSQL', () => {
  it('BR-62: nu expune SQL, parametri sau hash-uri în jurnalul de erori', () => {
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    try {
      new DatabaseLogger().logQueryError(
        'Detaliu cu date confidențiale',
        'INSERT INTO utilizatori (parola_hash) VALUES ($1)',
        ['hash-confidențial'],
      );
      expect(error).toHaveBeenCalledWith('Operație PostgreSQL eșuată.');
      expect(JSON.stringify(error.mock.calls)).not.toContain('confidențial');
    } finally {
      error.mockRestore();
    }
  });

  it('păstrează avertismentele fără să publice parametrii', () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    try {
      new DatabaseLogger().log('warn', 'Detaliu confidențial');
      expect(warn).toHaveBeenCalledWith('Avertisment PostgreSQL.');
    } finally {
      warn.mockRestore();
    }
  });
});
