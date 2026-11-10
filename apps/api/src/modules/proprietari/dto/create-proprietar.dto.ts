import { IsEmail, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { EmailText, OptionalText, PhoneText, Trim } from '../../../common/dto/transforms';

export class CreateProprietarDto {
  @Trim()
  @IsString({ message: 'Numele trebuie să aibă între 2 și 60 de caractere.' })
  @Length(2, 60, { message: 'Numele trebuie să aibă între 2 și 60 de caractere.' })
  nume: string;

  @Trim()
  @IsString({ message: 'Numele trebuie să aibă între 2 și 60 de caractere.' })
  @Length(2, 60, { message: 'Numele trebuie să aibă între 2 și 60 de caractere.' })
  prenume: string;

  @PhoneText()
  @Matches(/^\+?[0-9]{10,15}$/, {
    message: 'Telefonul trebuie să aibă între 10 și 15 cifre.',
  })
  telefon: string;

  @EmailText()
  @IsOptional()
  @IsEmail({}, { message: 'Adresa de email nu este validă.' })
  @MaxLength(120, { message: 'Adresa de email nu este validă.' })
  email?: string | null;

  @OptionalText()
  @IsOptional()
  @IsString({ message: 'Adresa trebuie să fie text.' })
  @MaxLength(255, { message: 'Adresa poate avea cel mult 255 de caractere.' })
  adresa?: string | null;

  @OptionalText()
  @IsOptional()
  @IsString({ message: 'Observațiile trebuie să fie text.' })
  @MaxLength(2000, { message: 'Observațiile pot avea cel mult 2000 de caractere.' })
  observatii?: string | null;
}
