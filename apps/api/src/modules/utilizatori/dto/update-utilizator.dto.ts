import { OmitType, PartialType } from '@nestjs/swagger';
import { IsBoolean, ValidateIf } from 'class-validator';
import { CreateUtilizatorDto } from './create-utilizator.dto';

export class UpdateUtilizatorDto extends PartialType(
  OmitType(CreateUtilizatorDto, ['parola'] as const),
  { skipNullProperties: false },
) {
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsBoolean({ message: 'Starea trebuie să fie adevărat sau fals.' })
  activ?: boolean;
}
