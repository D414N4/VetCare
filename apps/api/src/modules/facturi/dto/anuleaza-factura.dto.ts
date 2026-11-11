import { IsString, Length } from 'class-validator';
import { Trim } from '../../../common/dto/transforms';

export class AnuleazaFacturaDto {
  @Trim()
  @IsString({ message: 'Motivul anulării este obligatoriu.' })
  @Length(5, 255, { message: 'Motivul anulării trebuie să aibă între 5 și 255 de caractere.' })
  motiv: string;
}
