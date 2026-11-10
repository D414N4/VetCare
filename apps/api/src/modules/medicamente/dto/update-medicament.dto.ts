import { OmitType, PartialType } from '@nestjs/swagger';
import { IsBoolean, ValidateIf } from 'class-validator';
import { CreateMedicamentDto } from './create-medicament.dto';

export class UpdateMedicamentDto extends PartialType(
  OmitType(CreateMedicamentDto, ['stocCurent'] as const),
  { skipNullProperties: false },
) {
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsBoolean({ message: 'Starea trebuie să fie adevărat sau fals.' })
  activ?: boolean;
}
