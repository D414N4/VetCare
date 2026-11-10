import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Factura } from './factura.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Factura])],
  exports: [TypeOrmModule],
})
export class FacturiModule {}
