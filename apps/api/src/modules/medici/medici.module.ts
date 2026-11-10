import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Medic } from './medic.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Medic])],
  exports: [TypeOrmModule],
})
export class MediciModule {}
