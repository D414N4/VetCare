import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Rol, type UtilizatorDto } from '@vetcare/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { idPipe } from '../../common/validation';
import { CreateProgramareDto } from './dto/create-programare.dto';
import {
  QueryCalendarDto,
  QueryIntervaleLibereDto,
  QueryListaProgramariDto,
} from './dto/query-programari.dto';
import { UpdateProgramareDto } from './dto/update-programare.dto';
import { ProgramariService } from './programari.service';

@ApiTags('Programări')
@ApiBearerAuth()
@Roles(Rol.ADMIN, Rol.RECEPTIE, Rol.MEDIC)
@Controller('programari')
export class ProgramariController {
  constructor(private readonly service: ProgramariService) {}

  @Get()
  @ApiOperation({ summary: 'Citește calendarul programărilor' })
  calendar(@Query() query: QueryCalendarDto, @CurrentUser() user: UtilizatorDto) {
    return this.service.calendar(query, user);
  }

  @Get('lista')
  @ApiOperation({ summary: 'Listează programările paginate' })
  findAll(@Query() query: QueryListaProgramariDto, @CurrentUser() user: UtilizatorDto) {
    return this.service.findAll(query, user);
  }

  @Get('intervale-libere')
  @Roles(Rol.ADMIN, Rol.RECEPTIE)
  @ApiOperation({ summary: 'Caută intervalele libere ale medicului' })
  freeSlots(@Query() query: QueryIntervaleLibereDto) {
    return this.service.freeSlots(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Citește o programare' })
  findOne(@Param('id', idPipe) id: number, @CurrentUser() user: UtilizatorDto) {
    return this.service.findOne(id, user);
  }

  @Post()
  @Roles(Rol.ADMIN, Rol.RECEPTIE)
  @ApiOperation({ summary: 'Creează o programare' })
  create(@Body() dto: CreateProgramareDto, @CurrentUser() user: UtilizatorDto) {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @Roles(Rol.ADMIN, Rol.RECEPTIE)
  @ApiOperation({ summary: 'Modifică o programare activă' })
  update(@Param('id', idPipe) id: number, @Body() dto: UpdateProgramareDto) {
    return this.service.update(id, dto);
  }

  @Post(':id/anuleaza')
  @HttpCode(200)
  @Roles(Rol.ADMIN, Rol.RECEPTIE)
  @ApiOperation({ summary: 'Anulează o programare' })
  cancel(@Param('id', idPipe) id: number) {
    return this.service.changeStatus(id, 'anulata');
  }

  @Post(':id/neprezentat')
  @HttpCode(200)
  @Roles(Rol.ADMIN, Rol.RECEPTIE)
  @ApiOperation({ summary: 'Marchează neprezentarea' })
  noShow(@Param('id', idPipe) id: number) {
    return this.service.changeStatus(id, 'neprezentat');
  }
}
