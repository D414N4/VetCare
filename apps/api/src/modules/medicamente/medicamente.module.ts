import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Medicament } from './medicament.entity';
import { MedicamenteController } from './medicamente.controller';
import { MedicamenteService } from './medicamente.service';

@Module({
  imports: [TypeOrmModule.forFeature([Medicament])],
  controllers: [MedicamenteController],
  providers: [MedicamenteService],
  exports: [TypeOrmModule],
})
export class MedicamenteModule {}
