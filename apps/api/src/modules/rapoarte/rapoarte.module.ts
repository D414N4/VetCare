import { Module } from '@nestjs/common';
import { ConsultatiiModule } from '../consultatii/consultatii.module';
import { PdfModule } from '../pdf/pdf.module';
import { ProgramariModule } from '../programari/programari.module';
import { FisaPacientService } from './fisa-pacient.service';
import { RapoarteController } from './rapoarte.controller';
import { RapoarteService } from './rapoarte.service';

@Module({
  imports: [ProgramariModule, ConsultatiiModule, PdfModule],
  controllers: [RapoarteController],
  providers: [RapoarteService, FisaPacientService],
})
export class RapoarteModule {}
