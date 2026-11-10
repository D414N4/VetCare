import { IsDateString, IsInt, IsNumber, IsString, Length, Matches, Min } from 'class-validator';
import { Trim } from '../../../common/dto/transforms';

export class CreateProgramareDto {
  @IsInt({ message: 'Animalul trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Animalul trebuie să fie un identificator valid.' })
  animalId: number;

  @IsInt({ message: 'Medicul trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Medicul trebuie să fie un identificator valid.' })
  medicId: number;

  @Trim()
  @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/, {
    message: 'Data și ora trebuie să fie ISO 8601 cu fus orar explicit.',
  })
  @IsDateString({ strict: true }, { message: 'Data și ora nu sunt valide.' })
  dataOra: string;

  @IsNumber({}, { message: 'Durata trebuie să fie un număr de minute.' })
  durataMin: number;

  @Trim()
  @IsString({ message: 'Motivul trebuie să fie text.' })
  @Length(3, 255, { message: 'Motivul trebuie să aibă între 3 și 255 de caractere.' })
  motiv: string;
}
