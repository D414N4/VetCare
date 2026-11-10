import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';
import { ActivePaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { QueryOptiuniProprietariDto } from '../../proprietari/dto/query-proprietari.dto';

export class QueryAnimaleDto extends ActivePaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Specia trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Specia trebuie să fie un identificator valid.' })
  specieId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Proprietarul trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Proprietarul trebuie să fie un identificator valid.' })
  proprietarId?: number;
}

export class QueryOptiuniAnimaleDto extends QueryOptiuniProprietariDto {}
