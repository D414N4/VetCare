import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Rol } from '@vetcare/shared';
import { Roles } from '../../common/decorators/roles.decorator';
import { idPipe } from '../../common/validation';
import { ProprietariService } from './proprietari.service';
import { CreateProprietarDto } from './dto/create-proprietar.dto';
import { UpdateProprietarDto } from './dto/update-proprietar.dto';
import { QueryOptiuniProprietariDto, QueryProprietariDto } from './dto/query-proprietari.dto';

@ApiTags('Proprietari')
@ApiBearerAuth()
@Roles(Rol.ADMIN, Rol.RECEPTIE, Rol.MEDIC)
@Controller('proprietari')
export class ProprietariController {
  constructor(private readonly service: ProprietariService) {}

  @Get()
  @ApiOperation({ summary: 'Listează proprietarii' })
  findAll(@Query() query: QueryProprietariDto) {
    return this.service.findAll(query);
  }

  @Get('optiuni')
  @ApiOperation({ summary: 'Caută proprietarii activi pentru selectoare' })
  options(@Query() query: QueryOptiuniProprietariDto) {
    return this.service.options(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Citește proprietarul și toate animalele sale' })
  findOne(@Param('id', idPipe) id: number) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(Rol.ADMIN, Rol.RECEPTIE)
  @ApiOperation({ summary: 'Creează un proprietar' })
  create(@Body() dto: CreateProprietarDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles(Rol.ADMIN, Rol.RECEPTIE)
  @ApiOperation({ summary: 'Modifică sau dezactivează un proprietar' })
  update(@Param('id', idPipe) id: number, @Body() dto: UpdateProprietarDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @Roles(Rol.ADMIN, Rol.RECEPTIE)
  @ApiOperation({ summary: 'Șterge un proprietar fără referințe' })
  remove(@Param('id', idPipe) id: number) {
    return this.service.remove(id);
  }
}
