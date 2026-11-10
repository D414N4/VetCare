import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { MediciService } from './medici.service';
import { QueryOptiuniMediciDto } from './dto/query-optiuni-medici.dto';

@ApiTags('Medici')
@ApiBearerAuth()
@Controller('medici')
export class MediciController {
  constructor(private readonly service: MediciService) {}

  @Get('optiuni')
  @ApiOperation({ summary: 'Listează medicii activi pentru selectoare' })
  options(@Query() query: QueryOptiuniMediciDto) {
    return this.service.options(query);
  }
}
