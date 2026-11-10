import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Rol } from '@vetcare/shared';
import { Roles } from '../../common/decorators/roles.decorator';
import { idPipe } from '../../common/validation';
import { ServiciiService } from './servicii.service';
import { CreateServiciuDto } from './dto/create-serviciu.dto';
import { UpdateServiciuDto } from './dto/update-serviciu.dto';
import { QueryServiciiDto } from './dto/query-servicii.dto';

@ApiTags('Servicii')
@ApiBearerAuth()
@Controller('servicii')
export class ServiciiController {
  constructor(private readonly service: ServiciiService) {}

  @Get()
  @ApiOperation({ summary: 'Listează serviciile' })
  findAll(@Query() query: QueryServiciiDto) {
    return this.service.findAll(query);
  }

  @Get('optiuni')
  @ApiOperation({ summary: 'Listează serviciile active pentru selectoare' })
  options() {
    return this.service.options();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Citește un serviciu, inclusiv inactiv' })
  findOne(@Param('id', idPipe) id: number) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(Rol.ADMIN)
  @ApiOperation({ summary: 'Creează un serviciu' })
  create(@Body() dto: CreateServiciuDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles(Rol.ADMIN)
  @ApiOperation({ summary: 'Modifică sau dezactivează un serviciu' })
  update(@Param('id', idPipe) id: number, @Body() dto: UpdateServiciuDto) {
    return this.service.update(id, dto);
  }
}
