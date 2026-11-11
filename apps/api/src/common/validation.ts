import {
  BadRequestException,
  ParseIntPipe,
  ValidationPipe,
  type ArgumentMetadata,
} from '@nestjs/common';
import type { ValidationError } from 'class-validator';

export function validationError(errors: Record<string, string>): BadRequestException {
  return new BadRequestException({
    statusCode: 400,
    message: 'Datele trimise nu sunt valide.',
    error: 'Bad Request',
    errors,
  });
}

function flattenErrors(errors: ValidationError[], prefix = ''): Record<string, string> {
  return Object.fromEntries(
    errors.flatMap((error) => {
      const key = prefix ? `${prefix}.${error.property}` : error.property;
      const messages = error.constraints;
      const message = messages?.whitelistValidation
        ? `Câmpul ${key} nu este permis.`
        : messages && Object.values(messages)[0];
      return [
        ...(message ? [[key, message]] : []),
        ...Object.entries(flattenErrors(error.children ?? [], key)),
      ];
    }),
  );
}

export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) => validationError(flattenErrors(errors)),
  });
}

const MAX_ID = 2147483647;
const invalidId = () => new BadRequestException('Identificator invalid.');

/** `ParseIntPipe` limitat la cheile `integer` din PostgreSQL, ca depășirea să nu ajungă 500. */
class IdPipe extends ParseIntPipe {
  constructor() {
    super({ exceptionFactory: invalidId });
  }

  override async transform(value: string, metadata: ArgumentMetadata): Promise<number> {
    const id = await super.transform(value, metadata);
    if (id < 1 || id > MAX_ID) throw invalidId();
    return id;
  }
}

export const idPipe = new IdPipe();
