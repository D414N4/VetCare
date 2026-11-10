import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Rol, type UtilizatorDto } from '@vetcare/shared';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { idPipe } from '../../common/validation';
import { MedicamenteService } from './medicamente.service';
import { CreateMedicamentDto } from './dto/create-medicament.dto';
import { UpdateMedicamentDto } from './dto/update-medicament.dto';
import { QueryMedicamenteDto, QueryOptiuniMedicamenteDto } from './dto/query-medicamente.dto';
import { AjustareStocDto, IntrareStocDto } from './dto/stock.dto';

@ApiTags('Medicamente')
@ApiBearerAuth()
@Controller('medicamente')
export class MedicamenteController {
  constructor(private readonly service: MedicamenteService) {}

  @Get()
  @ApiOperation({ summary: 'Listează medicamentele și starea stocului' })
  findAll(@Query() query: QueryMedicamenteDto) {
    return this.service.findAll(query);
  }

  @Get('optiuni')
  @ApiOperation({ summary: 'Listează medicamentele active pentru selectoare' })
  options(@Query() query: QueryOptiuniMedicamenteDto) {
    return this.service.options(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Citește un medicament, inclusiv inactiv' })
  findOne(@Param('id', idPipe) id: number) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(Rol.ADMIN)
  @ApiOperation({ summary: 'Creează un medicament cu stoc inițial' })
  create(@Body() dto: CreateMedicamentDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles(Rol.ADMIN)
  @ApiOperation({ summary: 'Modifică sau dezactivează medicamentul fără modificarea stocului' })
  update(@Param('id', idPipe) id: number, @Body() dto: UpdateMedicamentDto) {
    return this.service.update(id, dto);
  }

  @Post(':id/intrare-stoc')
  @HttpCode(200)
  @Roles(Rol.ADMIN, Rol.RECEPTIE)
  @ApiOperation({ summary: 'Adaugă o cantitate în stoc' })
  addStock(@Param('id', idPipe) id: number, @Body() dto: IntrareStocDto) {
    return this.service.addStock(id, dto);
  }

  @Post(':id/ajustare-stoc')
  @HttpCode(200)
  @Roles(Rol.ADMIN)
  @ApiOperation({ summary: 'Ajustează stocul la inventar și înregistrează motivul' })
  adjustStock(
    @Param('id', idPipe) id: number,
    @Body() dto: AjustareStocDto,
    @CurrentUser() user: UtilizatorDto,
  ) {
    return this.service.adjustStock(id, dto, user.id);
  }
}
