import { IsNumber, IsString, Length, Max, Min } from 'class-validator';
import { Trim } from '../../../common/dto/transforms';
import { STOCK_MESSAGE } from './create-medicament.dto';

const QUANTITY_MESSAGE =
  'Cantitatea trebuie să fie mai mare decât 0 și cel mult 100000, cu cel mult două zecimale.';

export class IntrareStocDto {
  @IsNumber({ maxDecimalPlaces: 2 }, { message: QUANTITY_MESSAGE })
  @Min(0.01, { message: QUANTITY_MESSAGE })
  @Max(100000, { message: QUANTITY_MESSAGE })
  cantitate: number;
}

export class AjustareStocDto {
  @IsNumber({ maxDecimalPlaces: 2 }, { message: STOCK_MESSAGE })
  @Min(0, { message: STOCK_MESSAGE })
  @Max(99999999.99, { message: STOCK_MESSAGE })
  stocNou: number;

  @Trim()
  @IsString({ message: 'Motivul trebuie să aibă între 5 și 255 de caractere.' })
  @Length(5, 255, { message: 'Motivul trebuie să aibă între 5 și 255 de caractere.' })
  motiv: string;
}
