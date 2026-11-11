import { MetodaPlata } from '@vetcare/shared';
import { IsIn } from 'class-validator';

export class PlatesteFacturaDto {
  @IsIn(Object.values(MetodaPlata), { message: 'Metoda de plată nu este validă.' })
  metodaPlata: MetodaPlata;
}
