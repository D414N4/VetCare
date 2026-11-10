import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Rol } from '@vetcare/shared';
import { Roles } from '../../common/decorators/roles.decorator';
import { idPipe } from '../../common/validation';
import { AnimaleService } from './animale.service';
import { CreateAnimalDto } from './dto/create-animal.dto';
import { UpdateAnimalDto } from './dto/update-animal.dto';
import { QueryAnimaleDto, QueryOptiuniAnimaleDto } from './dto/query-animale.dto';

@ApiTags('Animale')
@ApiBearerAuth()
@Roles(Rol.ADMIN, Rol.RECEPTIE, Rol.MEDIC)
@Controller('animale')
export class AnimaleController {
  constructor(private readonly service: AnimaleService) {}

  @Get()
  @ApiOperation({ summary: 'Listează animalele' })
  findAll(@Query() query: QueryAnimaleDto) {
    return this.service.findAll(query);
  }

  @Get('optiuni')
  @ApiOperation({ summary: 'Caută animalele și proprietarii activi pentru selectoare' })
  options(@Query() query: QueryOptiuniAnimaleDto) {
    return this.service.options(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Citește antetul pacientului, inclusiv inactiv' })
  findOne(@Param('id', idPipe) id: number) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(Rol.ADMIN, Rol.RECEPTIE)
  @ApiOperation({ summary: 'Creează un animal' })
  create(@Body() dto: CreateAnimalDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles(Rol.ADMIN, Rol.RECEPTIE)
  @ApiOperation({ summary: 'Modifică sau dezactivează un animal' })
  update(@Param('id', idPipe) id: number, @Body() dto: UpdateAnimalDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @Roles(Rol.ADMIN, Rol.RECEPTIE)
  @ApiOperation({ summary: 'Șterge un animal fără istoric' })
  remove(@Param('id', idPipe) id: number) {
    return this.service.remove(id);
  }
}
