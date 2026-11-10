import { StareStoc } from '@vetcare/shared';
import { IsIn, IsOptional } from 'class-validator';
import { ActivePaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { Trim } from '../../../common/dto/transforms';

export class QueryOptiuniMedicamenteDto {
  @IsOptional()
  @IsIn(['true', 'false'], { message: 'Filtrul pentru vaccin nu este valid.' })
  esteVaccin?: 'true' | 'false';
}

export class QueryMedicamenteDto extends ActivePaginationQueryDto {
  @IsOptional()
  @IsIn(['true', 'false'], { message: 'Filtrul pentru vaccin nu este valid.' })
  esteVaccin?: 'true' | 'false';

  @IsOptional()
  @Trim()
  @IsIn(Object.values(StareStoc), { message: 'Starea stocului nu este validă.' })
  stareStoc?: StareStoc;
}
