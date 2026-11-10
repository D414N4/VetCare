import { IsString, MinLength } from 'class-validator';
import { ActivePaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { Trim } from '../../../common/dto/transforms';

export class QueryProprietariDto extends ActivePaginationQueryDto {}

export class QueryOptiuniProprietariDto {
  @Trim()
  @IsString({ message: 'Căutarea trebuie să fie text.' })
  @MinLength(2, { message: 'Căutarea trebuie să aibă cel puțin 2 caractere.' })
  search: string;
}
