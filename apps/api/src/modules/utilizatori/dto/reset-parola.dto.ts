import { IsByteLength, Matches } from 'class-validator';
import { MESAJ_PAROLA, REGEX_PAROLA } from '@vetcare/shared';
import { Trim } from '../../../common/dto/transforms';

export class ResetParolaDto {
  @Trim()
  @Matches(REGEX_PAROLA, { message: MESAJ_PAROLA })
  @IsByteLength(8, 72, { message: MESAJ_PAROLA })
  parolaNoua: string;
}
