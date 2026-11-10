import { IsIn, IsOptional } from 'class-validator';
import { Rol } from '@vetcare/shared';
import { ActivePaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class QueryUtilizatoriDto extends ActivePaginationQueryDto {
  @IsOptional()
  @IsIn(Object.values(Rol), { message: 'Rolul selectat nu este valid.' })
  rol?: Rol;
}
