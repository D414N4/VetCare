import { Transform, Type } from 'class-transformer';
import { IntersectionType, OmitType } from '@nestjs/swagger';
import {
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  Matches,
  Min,
} from 'class-validator';
import { StatusProgramare } from '@vetcare/shared';
import { DateRangeQueryDto } from '../../../common/dto/date-range-query.dto';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { QueryArray } from '../../../common/dto/transforms';

export class QueryProgramariDto extends DateRangeQueryDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    (Array.isArray(value) ? value : [value]).map((id: unknown) =>
      typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : id,
    ),
  )
  @IsArray({ message: 'Lista medicilor nu este validă.' })
  @IsInt({ each: true, message: 'Medicul trebuie să fie un identificator valid.' })
  @Min(1, { each: true, message: 'Medicul trebuie să fie un identificator valid.' })
  medicId?: number[];

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Animalul trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Animalul trebuie să fie un identificator valid.' })
  animalId?: number;

  @IsOptional()
  @QueryArray()
  @IsArray({ message: 'Lista statusurilor nu este validă.' })
  @IsIn(Object.values(StatusProgramare), { each: true, message: 'Statusul nu este valid.' })
  status?: StatusProgramare[];
}

export class QueryCalendarDto extends OmitType(QueryProgramariDto, ['de', 'pana'] as const) {
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Data de început trebuie să fie YYYY-MM-DD.' })
  @IsDateString({ strict: true }, { message: 'Data de început nu este validă.' })
  de: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Data de sfârșit trebuie să fie YYYY-MM-DD.' })
  @IsDateString({ strict: true }, { message: 'Data de sfârșit nu este validă.' })
  pana: string;
}

export class QueryListaProgramariDto extends IntersectionType(
  QueryProgramariDto,
  PaginationQueryDto,
) {}

export class QueryIntervaleLibereDto {
  @Type(() => Number)
  @IsInt({ message: 'Medicul trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Medicul trebuie să fie un identificator valid.' })
  medicId: number;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Data trebuie să fie YYYY-MM-DD.' })
  @IsDateString({ strict: true }, { message: 'Data nu este validă.' })
  data: string;

  @Type(() => Number)
  @IsNumber({}, { message: 'Durata trebuie să fie un număr de minute.' })
  durataMin = 30;
}
