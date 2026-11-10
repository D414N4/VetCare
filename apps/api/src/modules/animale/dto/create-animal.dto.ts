import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  Min,
  Validate,
  ValidateIf,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';
import { Sex } from '@vetcare/shared';
import { OptionalText, Trim } from '../../../common/dto/transforms';
import { isValidDay } from '../../../common/time';

@ValidatorConstraint({ name: 'dateOnly', async: false })
export class DateOnlyConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return typeof value === 'string' && isValidDay(value);
  }
}

export class CreateAnimalDto {
  @IsInt({ message: 'Proprietarul trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Proprietarul trebuie să fie un identificator valid.' })
  proprietarId: number;

  @IsInt({ message: 'Specia trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Specia trebuie să fie un identificator valid.' })
  specieId: number;

  @Trim()
  @IsString({ message: 'Numele trebuie să aibă între 1 și 60 de caractere.' })
  @Length(1, 60, { message: 'Numele trebuie să aibă între 1 și 60 de caractere.' })
  nume: string;

  @OptionalText()
  @IsOptional()
  @IsString({ message: 'Rasa trebuie să fie text.' })
  @MaxLength(80, { message: 'Rasa poate avea cel mult 80 de caractere.' })
  rasa?: string | null;

  @Trim()
  @IsIn(Object.values(Sex), { message: 'Sexul trebuie să fie M sau F.' })
  sex: Sex;

  @OptionalText()
  @IsOptional()
  @Validate(DateOnlyConstraint, {
    message: 'Data nașterii trebuie să fie o dată validă YYYY-MM-DD.',
  })
  dataNasterii?: string | null;

  @OptionalText()
  @IsOptional()
  @IsString({ message: 'Culoarea trebuie să fie text.' })
  @MaxLength(60, { message: 'Culoarea poate avea cel mult 60 de caractere.' })
  culoare?: string | null;

  @OptionalText()
  @IsOptional()
  @Matches(/^[0-9]{15}$/, { message: 'Microcipul trebuie să aibă exact 15 cifre.' })
  microcip?: string | null;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsBoolean({ message: 'Sterilizarea trebuie să fie adevărat sau fals.' })
  sterilizat?: boolean;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsBoolean({ message: 'Starea trebuie să fie adevărat sau fals.' })
  activ?: boolean;

  @OptionalText()
  @IsOptional()
  @IsString({ message: 'Observațiile trebuie să fie text.' })
  @MaxLength(2000, { message: 'Observațiile pot avea cel mult 2000 de caractere.' })
  observatii?: string | null;
}
