import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Rol, type UtilizatorDto } from '@vetcare/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { idPipe } from '../../common/validation';
import { AnuleazaFacturaDto } from './dto/anuleaza-factura.dto';
import { CreateFacturaDto } from './dto/create-factura.dto';
import { PlatesteFacturaDto } from './dto/plateste-factura.dto';
import { QueryFacturiDto } from './dto/query-facturi.dto';
import { FacturiService } from './facturi.service';

@ApiTags('Facturi')
@ApiBearerAuth()
@Roles(Rol.ADMIN, Rol.RECEPTIE)
@Controller('facturi')
export class FacturiController {
  constructor(private readonly service: FacturiService) {}

  @Get()
  @Roles(Rol.ADMIN, Rol.RECEPTIE, Rol.MEDIC)
  findAll(@Query() query: QueryFacturiDto) {
    return this.service.findAll(query);
  }

  @Get('de-emis')
  deEmis() {
    return this.service.deEmis();
  }

  @Get(':id')
  @Roles(Rol.ADMIN, Rol.RECEPTIE, Rol.MEDIC)
  findOne(@Param('id', idPipe) id: number) {
    return this.service.get(id);
  }

  @Get(':id/pdf')
  @Roles(Rol.ADMIN, Rol.RECEPTIE, Rol.MEDIC)
  async pdf(@Param('id', idPipe) id: number, @CurrentUser() user: UtilizatorDto) {
    const { filename, content } = await this.service.pdfDocument(id, user);
    return new StreamableFile(content, {
      type: 'application/pdf',
      disposition: `attachment; filename="${filename}"`,
      length: content.length,
    });
  }

  @Post()
  create(@Body() dto: CreateFacturaDto) {
    return this.service.create(dto);
  }

  @Post(':id/plateste')
  @HttpCode(200)
  pay(@Param('id', idPipe) id: number, @Body() dto: PlatesteFacturaDto) {
    return this.service.pay(id, dto.metodaPlata);
  }

  @Post(':id/anuleaza')
  @HttpCode(200)
  @Roles(Rol.ADMIN)
  cancel(@Param('id', idPipe) id: number, @Body() dto: AnuleazaFacturaDto) {
    return this.service.cancel(id, dto.motiv);
  }
}
