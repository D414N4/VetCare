import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Rol } from '@vetcare/shared';
import { Roles } from '../../common/decorators/roles.decorator';
import { idPipe } from '../../common/validation';
import { MediciService } from './medici.service';
import { QueryOptiuniMediciDto } from './dto/query-optiuni-medici.dto';
import { QueryMediciDto } from './dto/query-medici.dto';
import { CreateMedicDto } from './dto/create-medic.dto';
import { UpdateMedicDto } from './dto/update-medic.dto';

@ApiTags('Medici')
@ApiBearerAuth()
@Controller('medici')
export class MediciController {
  constructor(private readonly service: MediciService) {}

  @Get()
  @ApiOperation({ summary: 'Listează medicii' })
  findAll(@Query() query: QueryMediciDto) {
    return this.service.findAll(query);
  }

  @Get('optiuni')
  @ApiOperation({ summary: 'Listează medicii activi pentru selectoare' })
  options(@Query() query: QueryOptiuniMediciDto) {
    return this.service.options(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Citește un medic, inclusiv inactiv' })
  findOne(@Param('id', idPipe) id: number) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(Rol.ADMIN)
  @ApiOperation({ summary: 'Creează un medic' })
  create(@Body() dto: CreateMedicDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles(Rol.ADMIN)
  @ApiOperation({ summary: 'Modifică sau dezactivează un medic și contul asociat' })
  update(@Param('id', idPipe) id: number, @Body() dto: UpdateMedicDto) {
    return this.service.update(id, dto);
  }
}
