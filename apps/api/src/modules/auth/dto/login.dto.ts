import { IsByteLength, IsEmail, IsString, Length, MaxLength } from 'class-validator';
import { MESAJ_EMAIL, MESAJ_PAROLA } from '@vetcare/shared';
import { EmailText, Trim } from '../../../common/dto/transforms';

export class LoginDto {
  @EmailText()
  @IsEmail({}, { message: MESAJ_EMAIL })
  @MaxLength(120, { message: MESAJ_EMAIL })
  email: string;

  @Trim()
  @IsString({ message: 'Completați parola.' })
  @Length(1, 72, { message: 'Completați parola.' })
  @IsByteLength(1, 72, { message: MESAJ_PAROLA })
  parola: string;
}
