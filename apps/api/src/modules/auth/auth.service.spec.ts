import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { hash } from 'bcrypt';
import { Rol } from '@vetcare/shared';
import { AuthService, jwtExpirySeconds } from './auth.service';
import { UtilizatoriService } from '../utilizatori/utilizatori.service';
import { Utilizator } from '../utilizatori/utilizator.entity';

describe('AuthService', () => {
  const jwt = new JwtService({
    secret: 'cheie-unitara-fara-secrete-reale',
    signOptions: { expiresIn: jwtExpirySeconds('8h'), algorithm: 'HS256' },
    verifyOptions: { algorithms: ['HS256'] },
  });
  let users: UtilizatoriService;
  let service: AuthService;
  let user: Utilizator;

  beforeEach(async () => {
    const db = new DataSource({ type: 'postgres' });
    users = new UtilizatoriService(db.getRepository(Utilizator), db);
    user = Object.assign(new Utilizator(), {
      id: 1,
      email: 'admin@vetcare.ro',
      numeComplet: 'Administrator',
      rol: Rol.ADMIN,
      medicId: null,
      medic: null,
      activ: true,
      creatLa: new Date('2026-11-10T07:00:00Z'),
      parolaHash: await hash('Admin123!', 10),
    });
    jest.spyOn(users, 'findForLogin').mockResolvedValue(user);
    jest.spyOn(users, 'findForSession').mockResolvedValue(user);
    service = new AuthService(users, jwt);
  });
  afterEach(() => jest.restoreAllMocks());

  it('BR-63: întoarce același mesaj pentru email necunoscut și parolă greșită', async () => {
    await expect(service.login({ email: user.email, parola: 'Gresita123!' })).rejects.toThrow(
      'Email sau parolă incorecte.',
    );
    jest.mocked(users.findForLogin).mockResolvedValueOnce(null);
    await expect(
      service.login({ email: 'absent@exemplu.ro', parola: 'Gresita123!' }),
    ).rejects.toThrow('Email sau parolă incorecte.');
  });

  it('BR-63: refuză contul inactiv numai după verificarea parolei', async () => {
    user.activ = false;
    await expect(service.login({ email: user.email, parola: 'Admin123!' })).rejects.toThrow(
      'Contul este dezactivat.',
    );
    await expect(service.login({ email: user.email, parola: 'Gresita123!' })).rejects.toMatchObject(
      { status: 401 },
    );
  });

  it('BR-65: emite JWT semnat cu expirare exactă de 8 ore și fără hash', async () => {
    const result = await service.login({ email: user.email, parola: 'Admin123!' });
    const payload = await jwt.verifyAsync<{ sub: number; rol: string; iat: number; exp: number }>(
      result.accessToken,
    );
    expect(payload).toMatchObject({ sub: 1, rol: Rol.ADMIN });
    expect(payload.exp - payload.iat).toBe(8 * 3600);
    expect(result.utilizator).not.toHaveProperty('parolaHash');
  });

  it('BR-62: schimbă parola numai cu parola curentă corectă și o valoare nouă', async () => {
    const reset = jest.spyOn(users, 'resetPassword').mockResolvedValue(undefined);
    await expect(
      service.changePassword(1, { parolaCurenta: 'Gresita123!', parolaNoua: 'Noua12345!' }),
    ).rejects.toThrow('Parola curentă este incorectă.');
    await expect(
      service.changePassword(1, { parolaCurenta: 'Admin123!', parolaNoua: 'Admin123!' }),
    ).rejects.toThrow('Parola nouă trebuie să fie diferită de cea curentă.');
    await service.changePassword(1, { parolaCurenta: 'Admin123!', parolaNoua: 'Noua12345!' });
    expect(reset).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledWith(1, 'Noua12345!');
  });

  it('refuză o configurare de expirare nevalidă', () => {
    expect(jwtExpirySeconds('8h')).toBe(28800);
    expect(jwtExpirySeconds('60m')).toBe(3600);
    expect(() => jwtExpirySeconds('fara-expirare')).toThrow('JWT_EXPIRES_IN');
  });
});
