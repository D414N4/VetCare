import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { UtilizatorDto } from '@vetcare/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { SchimbaParolaDto } from './dto/schimba-parola.dto';

@ApiTags('Autentificare')
@Controller('auth')
export class AuthController {
  constructor(private readonly service: AuthService) {}

  @Post('login')
  @HttpCode(200)
  @Public()
  @ApiOperation({ summary: 'Autentifică un utilizator' })
  login(@Body() dto: LoginDto) {
    return this.service.login(dto);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Citește contul autentificat' })
  me(@CurrentUser() user: UtilizatorDto) {
    return user;
  }

  @Post('schimba-parola')
  @HttpCode(204)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Schimbă parola contului autentificat' })
  changePassword(@CurrentUser() user: UtilizatorDto, @Body() dto: SchimbaParolaDto) {
    return this.service.changePassword(user.id, dto);
  }
}
