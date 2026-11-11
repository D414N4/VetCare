import { Module } from '@nestjs/common';
import { ConsultatiiModule } from '../consultatii/consultatii.module';
import { ProgramariModule } from '../programari/programari.module';
import { RapoarteController } from './rapoarte.controller';
import { RapoarteService } from './rapoarte.service';

@Module({
  imports: [ProgramariModule, ConsultatiiModule],
  controllers: [RapoarteController],
  providers: [RapoarteService],
})
export class RapoarteModule {}
