import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Utilizator } from './utilizator.entity';
import { Medic } from '../medici/medic.entity';
import { UtilizatoriService } from './utilizatori.service';
import { UtilizatoriController } from './utilizatori.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Utilizator, Medic])],
  providers: [UtilizatoriService],
  controllers: [UtilizatoriController],
  exports: [TypeOrmModule, UtilizatoriService],
})
export class UtilizatoriModule {}
