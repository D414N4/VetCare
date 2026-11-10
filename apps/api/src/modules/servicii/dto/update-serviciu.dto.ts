import { PartialType } from '@nestjs/swagger';
import { IsBoolean, ValidateIf } from 'class-validator';
import { CreateServiciuDto } from './create-serviciu.dto';

export class UpdateServiciuDto extends PartialType(CreateServiciuDto, {
  skipNullProperties: false,
}) {
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsBoolean({ message: 'Starea trebuie să fie adevărat sau fals.' })
  activ?: boolean;
}
