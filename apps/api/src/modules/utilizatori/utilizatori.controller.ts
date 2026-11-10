import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Rol, type UtilizatorDto } from '@vetcare/shared';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { idPipe } from '../../common/validation';
import { UtilizatoriService } from './utilizatori.service';
import { CreateUtilizatorDto } from './dto/create-utilizator.dto';
import { UpdateUtilizatorDto } from './dto/update-utilizator.dto';
import { QueryUtilizatoriDto } from './dto/query-utilizatori.dto';
import { ResetParolaDto } from './dto/reset-parola.dto';

@ApiTags('Utilizatori')
@ApiBearerAuth()
@Roles(Rol.ADMIN)
@Controller('utilizatori')
export class UtilizatoriController {
  constructor(private readonly service: UtilizatoriService) {}

  @Get()
  @ApiOperation({ summary: 'Listează conturile de utilizator' })
  findAll(@Query() query: QueryUtilizatoriDto) {
    return this.service.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Citește un cont de utilizator' })
  findOne(@Param('id', idPipe) id: number) {
    return this.service.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Creează un cont de utilizator' })
  create(@Body() dto: CreateUtilizatorDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Modifică un cont de utilizator' })
  update(
    @Param('id', idPipe) id: number,
    @Body() dto: UpdateUtilizatorDto,
    @CurrentUser() user: UtilizatorDto,
  ) {
    return this.service.update(id, dto, user);
  }

  @Post(':id/reseteaza-parola')
  @HttpCode(204)
  @ApiOperation({ summary: 'Resetează parola unui cont' })
  resetPassword(@Param('id', idPipe) id: number, @Body() dto: ResetParolaDto) {
    return this.service.resetPassword(id, dto.parolaNoua);
  }
}
