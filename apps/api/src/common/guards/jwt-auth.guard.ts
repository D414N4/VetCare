import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PUBLIC_KEY } from '../decorators/public.decorator';
import type { AuthenticatedRequest } from '../decorators/current-user.decorator';
import { UtilizatoriService } from '../../modules/utilizatori/utilizatori.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly users: UtilizatoriService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (
      this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [
        context.getHandler(),
        context.getClass(),
      ])
    )
      return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const match = /^Bearer\s+(\S+)$/i.exec(request.headers.authorization ?? '');
    if (!match) throw new UnauthorizedException('Autentificare necesară.');
    let payload: unknown;
    try {
      payload = await this.jwt.verifyAsync<Record<string, unknown>>(match[1]);
    } catch (error: unknown) {
      if (
        error instanceof Error &&
        ['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError'].includes(error.name)
      ) {
        throw new UnauthorizedException('Sesiunea a expirat. Autentificați-vă din nou.');
      }
      throw error;
    }
    if (
      typeof payload !== 'object' ||
      payload === null ||
      !('sub' in payload) ||
      typeof payload.sub !== 'number' ||
      !Number.isInteger(payload.sub) ||
      payload.sub < 1
    ) {
      throw new UnauthorizedException('Sesiunea nu este validă.');
    }
    const user = await this.users.findForSession(payload.sub);
    if (!user) throw new UnauthorizedException('Sesiunea nu este validă.');
    if (!user.activ) throw new ForbiddenException('Contul este dezactivat.');
    request.user = this.users.toDto(user);
    return true;
  }
}
