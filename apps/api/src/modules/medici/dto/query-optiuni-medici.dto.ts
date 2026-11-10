import { IsIn, IsOptional } from 'class-validator';

export class QueryOptiuniMediciDto {
  @IsOptional()
  @IsIn(['true', 'false'], { message: 'Filtrul pentru cont nu este valid.' })
  faraCont?: 'true' | 'false';
}
