import { IsEmail, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { EmailText, OptionalText, PhoneText, Trim } from '../../../common/dto/transforms';

export class CreateMedicDto {
  @Trim()
  @IsString({ message: 'Numele trebuie să aibă între 2 și 60 de caractere.' })
  @Length(2, 60, { message: 'Numele trebuie să aibă între 2 și 60 de caractere.' })
  nume: string;

  @Trim()
  @IsString({ message: 'Numele trebuie să aibă între 2 și 60 de caractere.' })
  @Length(2, 60, { message: 'Numele trebuie să aibă între 2 și 60 de caractere.' })
  prenume: string;

  @OptionalText()
  @IsOptional()
  @IsString({ message: 'Specializarea trebuie să fie text.' })
  @MaxLength(100, { message: 'Specializarea poate avea cel mult 100 de caractere.' })
  specializare?: string | null;

  @PhoneText()
  @IsOptional()
  @Matches(/^\+?[0-9]{10,15}$/, {
    message: 'Telefonul trebuie să aibă între 10 și 15 cifre.',
  })
  telefon?: string | null;

  @EmailText()
  @IsOptional()
  @IsEmail({}, { message: 'Adresa de email nu este validă.' })
  @MaxLength(120, { message: 'Adresa de email nu este validă.' })
  email?: string | null;
}
