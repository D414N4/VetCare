import { IsInt, Max, Min } from 'class-validator';

export class CreateFacturaDto {
  @IsInt({ message: 'Consultația trebuie să fie un identificator valid.' })
  @Min(1, { message: 'Consultația trebuie să fie un identificator valid.' })
  @Max(2147483647, { message: 'Consultația trebuie să fie un identificator valid.' })
  consultatieId: number;
}
