import { IsString, Length } from 'class-validator';
import { Trim } from '../../../common/dto/transforms';

export class CreateSpecieDto {
  @Trim()
  @IsString({ message: 'Denumirea trebuie să aibă între 2 și 50 de caractere.' })
  @Length(2, 50, { message: 'Denumirea trebuie să aibă între 2 și 50 de caractere.' })
  denumire: string;
}
