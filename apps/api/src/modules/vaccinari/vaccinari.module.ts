import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Vaccinare } from './vaccinare.entity';
import { VaccinariController } from './vaccinari.controller';
import { VaccinariService } from './vaccinari.service';

@Module({
  imports: [TypeOrmModule.forFeature([Vaccinare])],
  controllers: [VaccinariController],
  providers: [VaccinariService],
  exports: [TypeOrmModule],
})
export class VaccinariModule {}
