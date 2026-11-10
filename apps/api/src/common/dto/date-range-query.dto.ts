import { IsDateString, IsOptional, Matches } from 'class-validator';

export class DateRangeQueryDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Data de început trebuie să fie YYYY-MM-DD.' })
  @IsDateString({ strict: true }, { message: 'Data de început nu este validă.' })
  de?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Data de sfârșit trebuie să fie YYYY-MM-DD.' })
  @IsDateString({ strict: true }, { message: 'Data de sfârșit nu este validă.' })
  pana?: string;
}
