import { createParamDecorator, type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { UtilizatorDto } from '@vetcare/shared';

export interface AuthenticatedRequest extends Request {
  user?: UtilizatorDto;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): UtilizatorDto => {
    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
    if (!user) throw new UnauthorizedException('Autentificare necesară.');
    return user;
  },
);
