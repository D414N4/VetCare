import { StareStoc } from '@vetcare/shared';
import { Transform, Type } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { DateRangeQueryDto } from '../../../common/dto/date-range-query.dto';
import { Trim } from '../../../common/dto/transforms';

const MAX_ID = 2147483647;
const ZILE = 'Orizontul trebuie să fie între 1 și 365 de zile.';
const SPECIE = 'Specia trebuie să fie un identificator valid.';
const VACCIN = 'Vaccinul trebuie să fie un identificator valid.';
const MEDIC = 'Medicul trebuie să fie un identificator valid.';

/** R3, R6: perioada; capetele lipsă primesc valorile implicite ale raportului. */
export class QueryPerioadaRaportDto extends DateRangeQueryDto {}

export class QueryRapeluriDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: ZILE })
  @Min(1, { message: ZILE })
  @Max(365, { message: ZILE })
  zile = 30;

  @IsOptional()
  @IsIn(['true', 'false'], { message: 'Filtrul pentru restanțe nu este valid.' })
  includeRestante: 'true' | 'false' = 'true';

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: SPECIE })
  @Min(1, { message: SPECIE })
  @Max(MAX_ID, { message: SPECIE })
  specieId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: VACCIN })
  @Min(1, { message: VACCIN })
  @Max(MAX_ID, { message: VACCIN })
  medicamentId?: number;
}

export class QueryOcupareDto extends DateRangeQueryDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    (Array.isArray(value) ? value : [value]).map((id: unknown) =>
      typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : id,
    ),
  )
  @IsArray({ message: 'Lista medicilor nu este validă.' })
  @IsInt({ each: true, message: MEDIC })
  @Min(1, { each: true, message: MEDIC })
  @Max(MAX_ID, { each: true, message: MEDIC })
  medicId?: number[];
}

export class QueryStocRaportDto extends DateRangeQueryDto {
  @IsOptional()
  @Trim()
  @IsIn(Object.values(StareStoc), { message: 'Starea stocului nu este validă.' })
  stareStoc?: StareStoc;

  @IsOptional()
  @IsIn(['true', 'false'], { message: 'Filtrul pentru vaccin nu este valid.' })
  esteVaccin?: 'true' | 'false';
}
