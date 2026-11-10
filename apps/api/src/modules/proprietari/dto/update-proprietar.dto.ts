import { PartialType } from '@nestjs/swagger';
import { IsBoolean, ValidateIf } from 'class-validator';
import { CreateProprietarDto } from './create-proprietar.dto';

export class UpdateProprietarDto extends PartialType(CreateProprietarDto, {
  skipNullProperties: false,
}) {
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsBoolean({ message: 'Starea trebuie să fie adevărat sau fals.' })
  activ?: boolean;
}
