import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Medicament } from './medicament.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Medicament])],
  exports: [TypeOrmModule],
})
export class MedicamenteModule {}
