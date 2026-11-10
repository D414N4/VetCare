import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthService } from './health.service';
import { Public } from './common/decorators/public.decorator';

@ApiTags('Sistem')
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'Verifică aplicația și conexiunea la baza de date' })
  check() {
    return this.health.check();
  }
}
