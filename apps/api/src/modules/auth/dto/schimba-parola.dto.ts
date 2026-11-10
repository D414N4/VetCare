import { IsByteLength, IsString, Length } from 'class-validator';
import { MESAJ_PAROLA } from '@vetcare/shared';
import { Trim } from '../../../common/dto/transforms';
import { ResetParolaDto } from '../../utilizatori/dto/reset-parola.dto';

export class SchimbaParolaDto extends ResetParolaDto {
  @Trim()
  @IsString({ message: 'Completați parola curentă.' })
  @Length(1, 72, { message: 'Completați parola curentă.' })
  @IsByteLength(1, 72, { message: MESAJ_PAROLA })
  parolaCurenta: string;
}
