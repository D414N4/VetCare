import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Rol, type UtilizatorDto } from '@vetcare/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { idPipe } from '../../common/validation';
import { ConsultatiiService } from './consultatii.service';
import {
  AddPrescriptieDto,
  AddServiciuDto,
  AddVaccinareDto,
  CreateConsultatieDto,
  QueryConsultatiiDto,
  UpdateConsultatieDto,
  UpdatePrescriptieDto,
  UpdateServiciuPrestatDto,
} from './dto/consultatii.dto';

@ApiTags('Consultații')
@ApiBearerAuth()
@Roles(Rol.ADMIN, Rol.MEDIC)
@Controller('consultatii')
export class ConsultatiiController {
  constructor(private readonly service: ConsultatiiService) {}

  @Get()
  @Roles(Rol.ADMIN, Rol.RECEPTIE, Rol.MEDIC)
  findAll(@Query() query: QueryConsultatiiDto) {
    return this.service.findAll(query);
  }

  @Get(':id')
  @Roles(Rol.ADMIN, Rol.RECEPTIE, Rol.MEDIC)
  findOne(@Param('id', idPipe) id: number, @CurrentUser() user: UtilizatorDto) {
    return this.service.get(id, user);
  }

  @Post()
  create(@Body() dto: CreateConsultatieDto, @CurrentUser() user: UtilizatorDto) {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  update(
    @Param('id', idPipe) id: number,
    @Body() dto: UpdateConsultatieDto,
    @CurrentUser() user: UtilizatorDto,
  ) {
    return this.service.update(id, dto, user);
  }

  @Post(':id/inchide')
  @HttpCode(200)
  close(@Param('id', idPipe) id: number, @CurrentUser() user: UtilizatorDto) {
    return this.service.close(id, user);
  }

  @Post(':id/redeschide')
  @HttpCode(200)
  reopen(@Param('id', idPipe) id: number, @CurrentUser() user: UtilizatorDto) {
    return this.service.reopen(id, user);
  }

  @Post(':id/servicii')
  addServiciu(
    @Param('id', idPipe) id: number,
    @Body() dto: AddServiciuDto,
    @CurrentUser() user: UtilizatorDto,
  ) {
    return this.service.addServiciu(id, dto, user);
  }

  @Patch(':id/servicii/:linieId')
  updateServiciu(
    @Param('id', idPipe) id: number,
    @Param('linieId', idPipe) lineId: number,
    @Body() dto: UpdateServiciuPrestatDto,
    @CurrentUser() user: UtilizatorDto,
  ) {
    return this.service.updateServiciu(id, lineId, dto, user);
  }

  @Delete(':id/servicii/:linieId')
  removeServiciu(
    @Param('id', idPipe) id: number,
    @Param('linieId', idPipe) lineId: number,
    @CurrentUser() user: UtilizatorDto,
  ) {
    return this.service.removeServiciu(id, lineId, user);
  }

  @Post(':id/prescriptii')
  addPrescriptie(
    @Param('id', idPipe) id: number,
    @Body() dto: AddPrescriptieDto,
    @CurrentUser() user: UtilizatorDto,
  ) {
    return this.service.addPrescriptie(id, dto, user);
  }

  @Patch(':id/prescriptii/:linieId')
  updatePrescriptie(
    @Param('id', idPipe) id: number,
    @Param('linieId', idPipe) lineId: number,
    @Body() dto: UpdatePrescriptieDto,
    @CurrentUser() user: UtilizatorDto,
  ) {
    return this.service.updatePrescriptie(id, lineId, dto, user);
  }

  @Delete(':id/prescriptii/:linieId')
  removePrescriptie(
    @Param('id', idPipe) id: number,
    @Param('linieId', idPipe) lineId: number,
    @CurrentUser() user: UtilizatorDto,
  ) {
    return this.service.removePrescriptie(id, lineId, user);
  }

  @Post(':id/vaccinari')
  addVaccinare(
    @Param('id', idPipe) id: number,
    @Body() dto: AddVaccinareDto,
    @CurrentUser() user: UtilizatorDto,
  ) {
    return this.service.addVaccinare(id, dto, user);
  }

  @Delete(':id/vaccinari/:vaccinareId')
  removeVaccinare(
    @Param('id', idPipe) id: number,
    @Param('vaccinareId', idPipe) vaccinationId: number,
    @CurrentUser() user: UtilizatorDto,
  ) {
    return this.service.removeVaccinare(id, vaccinationId, user);
  }
}
