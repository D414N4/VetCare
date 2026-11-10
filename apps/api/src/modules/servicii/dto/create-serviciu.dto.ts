import { CategorieServiciu } from '@vetcare/shared';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsString,
  Length,
  Max,
  Min,
  ValidateIf,
  IsDivisibleBy,
} from 'class-validator';
import { Trim } from '../../../common/dto/transforms';

const PRICE_MESSAGE = 'Prețul trebuie să fie un număr pozitiv, cu cel mult două zecimale.';
const DURATION_MESSAGE = 'Durata trebuie să fie între 15 și 480 de minute, multiplu de 15.';

export class CreateServiciuDto {
  @Trim()
  @IsString({ message: 'Denumirea trebuie să aibă între 3 și 120 de caractere.' })
  @Length(3, 120, { message: 'Denumirea trebuie să aibă între 3 și 120 de caractere.' })
  denumire: string;

  @Trim()
  @IsIn(Object.values(CategorieServiciu), { message: 'Categoria selectată nu este validă.' })
  categorie: CategorieServiciu;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: PRICE_MESSAGE })
  @Min(0, { message: PRICE_MESSAGE })
  @Max(99999999.99, { message: PRICE_MESSAGE })
  pret: number;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsInt({ message: DURATION_MESSAGE })
  @Min(15, { message: DURATION_MESSAGE })
  @Max(480, { message: DURATION_MESSAGE })
  @IsDivisibleBy(15, { message: DURATION_MESSAGE })
  durataMin?: number;
}
