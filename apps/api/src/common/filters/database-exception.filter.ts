import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ConflictException,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import type { Response } from 'express';

interface PgFailure extends Error {
  code?: string;
  constraint?: string;
}

const UNIQUE_MESSAGES: Record<string, string> = {
  uq_animale_microcip: 'Există deja un animal cu acest microcip.',
  uq_utilizatori_email: 'Există deja un cont cu acest email.',
  uq_servicii_denumire: 'Există deja o înregistrare cu această denumire.',
  uq_medicamente_denumire: 'Există deja o înregistrare cu această denumire.',
  uq_specii_denumire: 'Există deja o înregistrare cu această denumire.',
  uq_servicii_prestate: 'Serviciul este deja adăugat; modificați cantitatea.',
  uq_facturi_consultatie_activa: 'Consultația are deja o factură activă.',
  uq_consultatii_programare: 'Programarea are deja o consultație.',
};

export function translateDatabaseError(error: PgFailure, query: string): HttpException | null {
  switch (error.code) {
    case '23505':
      return new ConflictException(
        UNIQUE_MESSAGES[error.constraint ?? ''] ?? 'Înregistrarea există deja.',
      );
    case '23503':
      return /^\s*DELETE\b/i.test(query)
        ? new ConflictException(
            'Înregistrarea este folosită în alte evidențe și nu poate fi ștearsă. O puteți dezactiva.',
          )
        : new BadRequestException('Una dintre înregistrările selectate nu există.');
    case '23P01':
      return new ConflictException('Medicul are deja o programare în intervalul ales.');
    case '23514':
      return new BadRequestException(
        error.constraint === 'chk_medicamente_stoc'
          ? 'Stoc insuficient.'
          : 'Datele încalcă o regulă de validare.',
      );
    default:
      return null;
  }
}

@Catch(QueryFailedError)
export class DatabaseExceptionFilter implements ExceptionFilter<QueryFailedError<PgFailure>> {
  private readonly logger = new Logger(DatabaseExceptionFilter.name);

  catch(error: QueryFailedError<PgFailure>, host: ArgumentsHost): void {
    const translated = translateDatabaseError(error.driverError, error.query);
    if (!translated) {
      this.logger.error(
        `Eroare neașteptată PostgreSQL (${error.driverError.code ?? 'cod necunoscut'}).`,
      );
      host.switchToHttp().getResponse<Response>().status(500).json({
        statusCode: 500,
        message: 'A apărut o eroare internă.',
        error: 'Internal Server Error',
      });
      return;
    }
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(translated.getStatus())
      .json(translated.getResponse());
  }
}
