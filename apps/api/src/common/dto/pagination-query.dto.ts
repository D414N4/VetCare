import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Trim } from './transforms';

export class PaginationQueryDto {
  @Type(() => Number)
  @IsInt({ message: 'Pagina trebuie să fie un număr întreg pozitiv.' })
  @Min(1, { message: 'Pagina trebuie să fie un număr întreg pozitiv.' })
  page = 1;

  @Type(() => Number)
  @IsInt({ message: 'Numărul de rânduri trebuie să fie între 1 și 100.' })
  @Min(1, { message: 'Numărul de rânduri trebuie să fie între 1 și 100.' })
  @Max(100, { message: 'Numărul de rânduri trebuie să fie între 1 și 100.' })
  pageSize = 20;

  @IsOptional()
  @IsString({ message: 'Câmpul de sortare nu este valid.' })
  sort?: string;

  @IsOptional()
  @IsIn(['asc', 'desc'], { message: 'Ordinea trebuie să fie asc sau desc.' })
  order?: 'asc' | 'desc';

  @IsOptional()
  @Trim()
  @IsString({ message: 'Căutarea trebuie să fie text.' })
  search?: string;
}

export class ActivePaginationQueryDto extends PaginationQueryDto {
  @IsIn(['true', 'false', 'toate'], { message: 'Filtrul de stare nu este valid.' })
  activ: 'true' | 'false' | 'toate' = 'true';
}
