import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, Matches, Max, Min } from 'class-validator';
import { Trim } from '../../../common/dto/transforms';
import { AddVaccinareDto, ClinicalListQueryDto } from '../../consultatii/dto/consultatii.dto';

export class CreateVaccinareDto extends AddVaccinareDto {
  @IsInt({ message: 'Animalul trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Animalul trebuie să fie un identificator valid.' })
  @Max(2147483647, { message: 'Animalul trebuie să fie un identificator valid.' })
  animalId: number;

  @Trim()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Data administrării trebuie să fie YYYY-MM-DD.' })
  @IsDateString({ strict: true }, { message: 'Data administrării nu este validă.' })
  dataAdministrarii: string;
}

export class QueryVaccinariDto extends ClinicalListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Medicamentul trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Medicamentul trebuie să fie un identificator valid.' })
  @Max(2147483647, { message: 'Medicamentul trebuie să fie un identificator valid.' })
  medicamentId?: number;

  @IsOptional()
  @IsIn(['true', 'false'], { message: 'Filtrul pentru vaccinări externe nu este valid.' })
  externa?: 'true' | 'false';
}
