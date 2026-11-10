import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Rol } from '@vetcare/shared';
import { Roles } from '../../common/decorators/roles.decorator';
import { idPipe } from '../../common/validation';
import { SpeciiService } from './specii.service';
import { CreateSpecieDto } from './dto/create-specie.dto';
import { UpdateSpecieDto } from './dto/update-specie.dto';

@ApiTags('Specii')
@ApiBearerAuth()
@Controller('specii')
export class SpeciiController {
  constructor(private readonly service: SpeciiService) {}

  @Get()
  @ApiOperation({ summary: 'Listează toate speciile cu numărul total de animale' })
  findAll() {
    return this.service.findAll();
  }

  @Post()
  @Roles(Rol.ADMIN)
  @ApiOperation({ summary: 'Creează o specie' })
  create(@Body() dto: CreateSpecieDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles(Rol.ADMIN)
  @ApiOperation({ summary: 'Modifică o specie' })
  update(@Param('id', idPipe) id: number, @Body() dto: UpdateSpecieDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @Roles(Rol.ADMIN)
  @ApiOperation({ summary: 'Șterge o specie doar dacă nu are animale' })
  remove(@Param('id', idPipe) id: number) {
    return this.service.remove(id);
  }
}
