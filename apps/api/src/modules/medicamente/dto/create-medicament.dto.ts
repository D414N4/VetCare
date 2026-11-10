import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { OptionalText, Trim } from '../../../common/dto/transforms';

const PRICE_MESSAGE = 'Prețul trebuie să fie un număr pozitiv, cu cel mult două zecimale.';
export const STOCK_MESSAGE =
  'Stocul trebuie să fie între 0 și 99999999,99, cu cel mult două zecimale.';

export class CreateMedicamentDto {
  @Trim()
  @IsString({ message: 'Denumirea trebuie să aibă între 3 și 120 de caractere.' })
  @Length(3, 120, { message: 'Denumirea trebuie să aibă între 3 și 120 de caractere.' })
  denumire: string;

  @OptionalText()
  @IsOptional()
  @IsString({ message: 'Forma trebuie să fie text.' })
  @MaxLength(40, { message: 'Forma poate avea cel mult 40 de caractere.' })
  forma?: string | null;

  @Trim()
  @IsString({ message: 'Unitatea de măsură trebuie să aibă între 1 și 20 de caractere.' })
  @Length(1, 20, { message: 'Unitatea de măsură trebuie să aibă între 1 și 20 de caractere.' })
  unitateMasura: string;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: PRICE_MESSAGE })
  @Min(0, { message: PRICE_MESSAGE })
  @Max(99999999.99, { message: PRICE_MESSAGE })
  pretUnitar: number;

  @IsBoolean({ message: 'Tipul vaccin trebuie să fie adevărat sau fals.' })
  esteVaccin: boolean;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: STOCK_MESSAGE })
  @Min(0, { message: STOCK_MESSAGE })
  @Max(99999999.99, { message: STOCK_MESSAGE })
  stocCurent?: number;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: STOCK_MESSAGE })
  @Min(0, { message: STOCK_MESSAGE })
  @Max(99999999.99, { message: STOCK_MESSAGE })
  stocMinim?: number;
}
