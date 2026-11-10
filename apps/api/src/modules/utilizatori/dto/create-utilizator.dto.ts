import { Type } from 'class-transformer';
import {
  IsByteLength,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { MESAJ_EMAIL, MESAJ_PAROLA, REGEX_PAROLA, Rol } from '@vetcare/shared';
import { EmailText, Trim } from '../../../common/dto/transforms';

export class CreateUtilizatorDto {
  @EmailText()
  @IsEmail({}, { message: MESAJ_EMAIL })
  @MaxLength(120, { message: MESAJ_EMAIL })
  email: string;

  @Trim()
  @IsString({ message: 'Numele complet trebuie să aibă între 3 și 120 de caractere.' })
  @Length(3, 120, { message: 'Numele complet trebuie să aibă între 3 și 120 de caractere.' })
  numeComplet: string;

  @Trim()
  @IsIn(Object.values(Rol), { message: 'Rolul selectat nu este valid.' })
  rol: Rol;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Selectați un medic activ fără cont.' })
  @Min(1, { message: 'Selectați un medic activ fără cont.' })
  medicId?: number | null;

  @Trim()
  @Matches(REGEX_PAROLA, { message: MESAJ_PAROLA })
  @IsByteLength(8, 72, { message: MESAJ_PAROLA })
  parola: string;
}
