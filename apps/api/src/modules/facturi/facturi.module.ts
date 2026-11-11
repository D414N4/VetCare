import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConsultatiiModule } from '../consultatii/consultatii.module';
import { PdfModule } from '../pdf/pdf.module';
import { Factura } from './factura.entity';
import { FacturiController } from './facturi.controller';
import { FacturiService } from './facturi.service';

@Module({
  imports: [TypeOrmModule.forFeature([Factura]), ConsultatiiModule, PdfModule],
  controllers: [FacturiController],
  providers: [FacturiService],
  exports: [TypeOrmModule],
})
export class FacturiModule {}
