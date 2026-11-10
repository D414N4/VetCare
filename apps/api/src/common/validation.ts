import { BadRequestException, ParseIntPipe, ValidationPipe } from '@nestjs/common';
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

export const idPipe = new ParseIntPipe({
  exceptionFactory: () => new BadRequestException('Identificator invalid.'),
});
