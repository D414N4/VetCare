import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcrypt';
import type { UtilizatorDto } from '@vetcare/shared';
import { UtilizatoriService } from '../utilizatori/utilizatori.service';
import { LoginDto } from './dto/login.dto';
import { SchimbaParolaDto } from './dto/schimba-parola.dto';

const DUMMY_HASH = '$2b$10$33uTL4oW/fipekUpTEL1nu2azVLjZpobdezPGsCL834h3mEutf.G.';

export function jwtExpirySeconds(value: string): number {
  const match = /^([1-9]\d*)(s|m|h|d)?$/.exec(value);
  if (!match) throw new Error('JWT_EXPIRES_IN trebuie să fie o durată validă, de exemplu 8h.');
  const units: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  const seconds = Number(match[1]) * units[match[2] ?? 's'];
  if (!Number.isSafeInteger(seconds)) throw new Error('JWT_EXPIRES_IN este prea mare.');
  return seconds;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UtilizatoriService,
    private readonly jwt: JwtService,
  ) {}

  async login(dto: LoginDto): Promise<{ accessToken: string; utilizator: UtilizatorDto }> {
    const user = await this.users.findForLogin(dto.email);
    const valid = await compare(dto.parola, user?.parolaHash ?? DUMMY_HASH);
    if (!user || !valid) throw new UnauthorizedException('Email sau parolă incorecte.');
    if (!user.activ) throw new ForbiddenException('Contul este dezactivat.');
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      rol: user.rol,
      medicId: user.medicId,
    });
    return { accessToken, utilizator: this.users.toDto(user) };
  }

  async changePassword(id: number, dto: SchimbaParolaDto): Promise<void> {
    const session = await this.users.findForSession(id);
    if (!session) throw new UnauthorizedException('Sesiunea nu este validă.');
    const user = await this.users.findForLogin(session.email);
    if (!user || !(await compare(dto.parolaCurenta, user.parolaHash))) {
      throw new BadRequestException('Parola curentă este incorectă.');
    }
    if (await compare(dto.parolaNoua, user.parolaHash)) {
      throw new BadRequestException('Parola nouă trebuie să fie diferită de cea curentă.');
    }
    await this.users.resetPassword(id, dto.parolaNoua);
  }
}
