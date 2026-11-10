import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Vaccinare } from './vaccinare.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Vaccinare])],
  exports: [TypeOrmModule],
})
export class VaccinariModule {}
