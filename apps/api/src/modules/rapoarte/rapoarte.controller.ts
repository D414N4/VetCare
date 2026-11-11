import { Controller, Get, Param, Query, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Rol, type UtilizatorDto } from '@vetcare/shared';
import { attachmentDisposition } from '../../common/content-disposition';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { idPipe } from '../../common/validation';
import {
  QueryOcupareDto,
  QueryPerioadaRaportDto,
  QueryRapeluriDto,
  QueryStocRaportDto,
} from './dto/query-rapoarte.dto';
import { FisaPacientService } from './fisa-pacient.service';
import { RapoarteService } from './rapoarte.service';

@ApiTags('Rapoarte')
@ApiBearerAuth()
@Roles(Rol.ADMIN, Rol.RECEPTIE, Rol.MEDIC)
@Controller('rapoarte')
export class RapoarteController {
  constructor(
    private readonly service: RapoarteService,
    private readonly fisaPacient: FisaPacientService,
  ) {}

  @Get('fisa-pacient/:animalId')
  fisa(@Param('animalId', idPipe) animalId: number, @CurrentUser() user: UtilizatorDto) {
    return this.fisaPacient.fisa(animalId, user);
  }

  @Get('fisa-pacient/:animalId/pdf')
  async fisaPdf(@Param('animalId', idPipe) animalId: number, @CurrentUser() user: UtilizatorDto) {
    const { filename, content } = await this.fisaPacient.pdfDocument(animalId, user);
    return new StreamableFile(content, {
      type: 'application/pdf',
      disposition: attachmentDisposition(filename),
      length: content.length,
    });
  }

  @Get('rapeluri')
  rapeluri(@Query() query: QueryRapeluriDto) {
    return this.service.rapeluri(query);
  }

  @Get('incasari')
  @Roles(Rol.ADMIN)
  incasari(@Query() query: QueryPerioadaRaportDto) {
    return this.service.incasari(query);
  }

  @Get('ocupare')
  @Roles(Rol.ADMIN)
  ocupare(@Query() query: QueryOcupareDto) {
    return this.service.ocupare(query);
  }

  @Get('stoc')
  stoc(@Query() query: QueryStocRaportDto) {
    return this.service.stoc(query);
  }

  @Get('specii')
  @Roles(Rol.ADMIN, Rol.MEDIC)
  specii(@Query() query: QueryPerioadaRaportDto) {
    return this.service.specii(query);
  }

  @Get('tablou-de-bord')
  tabloDeBord(@CurrentUser() user: UtilizatorDto) {
    return this.service.tabloDeBord(user);
  }
}
