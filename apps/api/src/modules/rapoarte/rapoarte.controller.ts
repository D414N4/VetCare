import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Rol, type UtilizatorDto } from '@vetcare/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RapoarteService } from './rapoarte.service';

@ApiTags('Rapoarte')
@ApiBearerAuth()
@Roles(Rol.ADMIN, Rol.RECEPTIE, Rol.MEDIC)
@Controller('rapoarte')
export class RapoarteController {
  constructor(private readonly service: RapoarteService) {}

  @Get('tablou-de-bord')
  tabloDeBord(@CurrentUser() user: UtilizatorDto) {
    return this.service.tabloDeBord(user);
  }
}
