import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { Rol } from '@vetcare/shared';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';
import { PUBLIC_KEY } from '../decorators/public.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import type { AuthenticatedRequest } from '../decorators/current-user.decorator';
import { UtilizatoriService } from '../../modules/utilizatori/utilizatori.service';
import { Utilizator } from '../../modules/utilizatori/utilizator.entity';

describe('Guards globale', () => {
  class TestController {}
  const handler = () => undefined;
  const user = Object.assign(new Utilizator(), {
    id: 1,
    rol: Rol.RECEPTIE,
    email: 'receptie@vetcare.ro',
    numeComplet: 'Recepție',
    medicId: null,
    medic: null,
    activ: true,
    creatLa: new Date('2026-11-10T07:00:00Z'),
  });
  let users: UtilizatoriService;
  let jwt: JwtService;
  let guard: JwtAuthGuard;
  let request: Pick<AuthenticatedRequest, 'headers' | 'user'>;
  let context: ExecutionContextHost;

  beforeEach(() => {
    const db = new DataSource({ type: 'postgres' });
    users = new UtilizatoriService(db.getRepository(Utilizator), db);
    jwt = new JwtService({ secret: 'cheie-unitara-fara-secrete-reale' });
    guard = new JwtAuthGuard(new Reflector(), jwt, users);
    request = { headers: { authorization: 'Bearer token-unitar' } };
    context = new ExecutionContextHost([request, {}, () => undefined], TestController, handler);
    jest.spyOn(jwt, 'verifyAsync').mockResolvedValue({ sub: 1, rol: Rol.ADMIN });
    jest.spyOn(users, 'findForSession').mockResolvedValue({ ...user });
  });
  afterEach(() => {
    Reflect.deleteMetadata(PUBLIC_KEY, handler);
    Reflect.deleteMetadata(ROLES_KEY, handler);
    jest.restoreAllMocks();
  });

  it('permite exclusiv rutele marcate public fără token', async () => {
    request.headers = {};
    await expect(guard.canActivate(context)).rejects.toMatchObject({ status: 401 });
    Reflect.defineMetadata(PUBLIC_KEY, true, handler);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(jwt.verifyAsync).not.toHaveBeenCalled();
  });

  it('BR-65: folosește rolul actual din DB, nu rolul vechi din JWT', async () => {
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user?.rol).toBe(Rol.RECEPTIE);
    expect(request.user).not.toHaveProperty('parolaHash');
    Reflect.defineMetadata(ROLES_KEY, [Rol.ADMIN], handler);
    expect(() => new RolesGuard(new Reflector()).canActivate(context)).toThrow(
      'Nu aveți acces la această resursă.',
    );
  });

  it('BR-63: refuză contul dezactivat după emiterea tokenului', async () => {
    jest.mocked(users.findForSession).mockResolvedValueOnce({ ...user, activ: false });
    await expect(guard.canActivate(context)).rejects.toMatchObject({ status: 403 });
  });

  it('BR-65: refuză tokenul expirat și subiectul invalid', async () => {
    const expired = Object.assign(new Error('Expirat'), { name: 'TokenExpiredError' });
    jest.mocked(jwt.verifyAsync).mockRejectedValueOnce(expired);
    await expect(guard.canActivate(context)).rejects.toMatchObject({ status: 401 });
    jest.mocked(jwt.verifyAsync).mockResolvedValueOnce({ sub: '1' });
    await expect(guard.canActivate(context)).rejects.toMatchObject({ status: 401 });
    jest.mocked(jwt.verifyAsync).mockRestore();
    request.headers.authorization = `Bearer ${await jwt.signAsync('null')}`;
    await expect(guard.canActivate(context)).rejects.toMatchObject({ status: 401 });
  });

  it('nu maschează o eroare internă ca token invalid', async () => {
    jest.mocked(jwt.verifyAsync).mockRejectedValueOnce(new Error('Defect intern'));
    await expect(guard.canActivate(context)).rejects.toThrow('Defect intern');
  });

  it('permite rolurile declarate explicit', () => {
    request.user = users.toDto(user);
    Reflect.defineMetadata(ROLES_KEY, [Rol.ADMIN, Rol.RECEPTIE], handler);
    expect(new RolesGuard(new Reflector()).canActivate(context)).toBe(true);
  });
});
