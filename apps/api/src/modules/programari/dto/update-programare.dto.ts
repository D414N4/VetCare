import { PartialType, PickType } from '@nestjs/swagger';
import { CreateProgramareDto } from './create-programare.dto';

export class UpdateProgramareDto extends PartialType(
  PickType(CreateProgramareDto, ['medicId', 'dataOra', 'durataMin', 'motiv'] as const),
  { skipNullProperties: false },
) {}
