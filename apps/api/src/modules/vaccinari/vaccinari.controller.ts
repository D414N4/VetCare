import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Rol, type UtilizatorDto } from '@vetcare/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { idPipe } from '../../common/validation';
import { VaccinareFieldsDto } from '../consultatii/dto/consultatii.dto';
import { CreateVaccinareDto, QueryVaccinariDto } from './dto/vaccinari.dto';
import { VaccinariService } from './vaccinari.service';

@ApiTags('Vaccinări')
@ApiBearerAuth()
@Roles(Rol.ADMIN, Rol.RECEPTIE, Rol.MEDIC)
@Controller('vaccinari')
export class VaccinariController {
  constructor(private readonly service: VaccinariService) {}

  @Get()
  findAll(@Query() query: QueryVaccinariDto) {
    return this.service.findAll(query);
  }

  @Post()
  create(@Body() dto: CreateVaccinareDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', idPipe) id: number,
    @Body() dto: VaccinareFieldsDto,
    @CurrentUser() user: UtilizatorDto,
  ) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', idPipe) id: number) {
    return this.service.remove(id);
  }
}
