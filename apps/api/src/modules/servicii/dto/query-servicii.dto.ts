import { CategorieServiciu } from '@vetcare/shared';
import { IsIn, IsOptional } from 'class-validator';
import { ActivePaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { Trim } from '../../../common/dto/transforms';

export class QueryServiciiDto extends ActivePaginationQueryDto {
  @IsOptional()
  @Trim()
  @IsIn(Object.values(CategorieServiciu), { message: 'Categoria selectată nu este validă.' })
  categorie?: CategorieServiciu;
}
