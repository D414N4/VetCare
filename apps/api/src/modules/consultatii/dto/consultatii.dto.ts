import { IntersectionType, PartialType, PickType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { DateRangeQueryDto } from '../../../common/dto/date-range-query.dto';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { OptionalText, Trim } from '../../../common/dto/transforms';

export class CreateConsultatieDto {
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsInt({ message: 'Programarea trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Programarea trebuie să fie un identificator valid.' })
  @Max(2147483647, { message: 'Programarea trebuie să fie un identificator valid.' })
  programareId?: number;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsInt({ message: 'Animalul trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Animalul trebuie să fie un identificator valid.' })
  @Max(2147483647, { message: 'Animalul trebuie să fie un identificator valid.' })
  animalId?: number;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsInt({ message: 'Medicul trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Medicul trebuie să fie un identificator valid.' })
  @Max(2147483647, { message: 'Medicul trebuie să fie un identificator valid.' })
  medicId?: number;
}

export class UpdateConsultatieDto {
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Greutatea trebuie să fie un număr cu cel mult două zecimale.' },
  )
  @Min(0.01, { message: 'Greutatea trebuie să fie mai mare decât 0 și cel mult 200 kg.' })
  @Max(200, { message: 'Greutatea trebuie să fie mai mare decât 0 și cel mult 200 kg.' })
  greutateKg?: number | null;

  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 1 },
    { message: 'Temperatura trebuie să fie un număr cu cel mult o zecimală.' },
  )
  @Min(30, { message: 'Temperatura trebuie să fie între 30 și 45 °C.' })
  @Max(45, { message: 'Temperatura trebuie să fie între 30 și 45 °C.' })
  temperatura?: number | null;

  @IsOptional()
  @OptionalText()
  @IsString({ message: 'Anamneza trebuie să fie text.' })
  @MaxLength(5000, { message: 'Anamneza poate avea cel mult 5000 de caractere.' })
  anamneza?: string | null;

  @IsOptional()
  @OptionalText()
  @IsString({ message: 'Diagnosticul trebuie să fie text.' })
  @MaxLength(5000, { message: 'Diagnosticul poate avea cel mult 5000 de caractere.' })
  diagnostic?: string | null;

  @IsOptional()
  @OptionalText()
  @IsString({ message: 'Recomandările trebuie să fie text.' })
  @MaxLength(5000, { message: 'Recomandările pot avea cel mult 5000 de caractere.' })
  recomandari?: string | null;
}

export class ServiceQuantityDto {
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsInt({ message: 'Cantitatea trebuie să fie un număr întreg între 1 și 99.' })
  @Min(1, { message: 'Cantitatea trebuie să fie un număr întreg între 1 și 99.' })
  @Max(99, { message: 'Cantitatea trebuie să fie un număr întreg între 1 și 99.' })
  cantitate = 1;
}

export class AddServiciuDto extends ServiceQuantityDto {
  @IsInt({ message: 'Serviciul trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Serviciul trebuie să fie un identificator valid.' })
  @Max(2147483647, { message: 'Serviciul trebuie să fie un identificator valid.' })
  serviciuId: number;
}

export class UpdateServiciuPrestatDto {
  @IsInt({ message: 'Cantitatea trebuie să fie un număr întreg între 1 și 99.' })
  @Min(1, { message: 'Cantitatea trebuie să fie un număr întreg între 1 și 99.' })
  @Max(99, { message: 'Cantitatea trebuie să fie un număr întreg între 1 și 99.' })
  cantitate: number;
}

export class AddPrescriptieDto {
  @IsInt({ message: 'Medicamentul trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Medicamentul trebuie să fie un identificator valid.' })
  @Max(2147483647, { message: 'Medicamentul trebuie să fie un identificator valid.' })
  medicamentId: number;

  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Cantitatea trebuie să fie un număr cu cel mult două zecimale.' },
  )
  @Min(0.01, { message: 'Cantitatea trebuie să fie mai mare decât 0 și cel mult 1000.' })
  @Max(1000, { message: 'Cantitatea trebuie să fie mai mare decât 0 și cel mult 1000.' })
  cantitate: number;

  @Trim()
  @IsString({ message: 'Doza trebuie să fie text.' })
  @Length(2, 100, { message: 'Doza trebuie să aibă între 2 și 100 de caractere.' })
  doza: string;

  @IsOptional()
  @IsInt({ message: 'Durata trebuie să fie un număr întreg între 1 și 365 de zile.' })
  @Min(1, { message: 'Durata trebuie să fie un număr întreg între 1 și 365 de zile.' })
  @Max(365, { message: 'Durata trebuie să fie un număr întreg între 1 și 365 de zile.' })
  durataZile?: number | null;

  @IsOptional()
  @OptionalText()
  @IsString({ message: 'Instrucțiunile trebuie să fie text.' })
  @MaxLength(1000, { message: 'Instrucțiunile pot avea cel mult 1000 de caractere.' })
  instructiuni?: string | null;

  @IsBoolean({ message: 'Eliberat trebuie să fie true sau false.' })
  eliberat: boolean;
}

export class UpdatePrescriptieDto extends PartialType(
  PickType(AddPrescriptieDto, ['doza', 'durataZile', 'instructiuni'] as const),
  { skipNullProperties: false },
) {}

export class VaccinareFieldsDto {
  @IsOptional()
  @Trim()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Data rapelului trebuie să fie YYYY-MM-DD.' })
  @IsDateString({ strict: true }, { message: 'Data rapelului nu este validă.' })
  dataRapel?: string | null;

  @IsOptional()
  @OptionalText()
  @IsString({ message: 'Seria lotului trebuie să fie text.' })
  @MaxLength(50, { message: 'Seria lotului poate avea cel mult 50 de caractere.' })
  serieLot?: string | null;

  @IsOptional()
  @OptionalText()
  @IsString({ message: 'Observațiile trebuie să fie text.' })
  @MaxLength(255, { message: 'Observațiile pot avea cel mult 255 de caractere.' })
  observatii?: string | null;
}

export class AddVaccinareDto extends VaccinareFieldsDto {
  @IsInt({ message: 'Medicamentul trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Medicamentul trebuie să fie un identificator valid.' })
  @Max(2147483647, { message: 'Medicamentul trebuie să fie un identificator valid.' })
  medicamentId: number;
}

export class ClinicalListQueryDto extends IntersectionType(PaginationQueryDto, DateRangeQueryDto) {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Animalul trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Animalul trebuie să fie un identificator valid.' })
  @Max(2147483647, { message: 'Animalul trebuie să fie un identificator valid.' })
  animalId?: number;
}

export class QueryConsultatiiDto extends ClinicalListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Medicul trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Medicul trebuie să fie un identificator valid.' })
  @Max(2147483647, { message: 'Medicul trebuie să fie un identificator valid.' })
  medicId?: number;

  @IsOptional()
  @IsIn(['true', 'false'], { message: 'Filtrul de închidere nu este valid.' })
  inchisa?: 'true' | 'false';

  @IsOptional()
  @IsIn(['true', 'false'], { message: 'Filtrul de facturare nu este valid.' })
  facturata?: 'true' | 'false';
}
