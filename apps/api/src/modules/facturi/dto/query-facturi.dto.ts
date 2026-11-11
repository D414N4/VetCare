import { IntersectionType } from '@nestjs/swagger';
import { MetodaPlata, StatusFactura } from '@vetcare/shared';
import { Type } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { DateRangeQueryDto } from '../../../common/dto/date-range-query.dto';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { QueryArray } from '../../../common/dto/transforms';

export class QueryFacturiDto extends IntersectionType(PaginationQueryDto, DateRangeQueryDto) {
  @IsOptional()
  @QueryArray()
  @IsArray({ message: 'Lista statusurilor nu este validă.' })
  @IsIn(Object.values(StatusFactura), { each: true, message: 'Statusul nu este valid.' })
  status?: StatusFactura[];

  @IsOptional()
  @IsIn(Object.values(MetodaPlata), { message: 'Metoda de plată nu este validă.' })
  metodaPlata?: MetodaPlata;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Proprietarul trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Proprietarul trebuie să fie un identificator valid.' })
  @Max(2147483647, { message: 'Proprietarul trebuie să fie un identificator valid.' })
  proprietarId?: number;
}
