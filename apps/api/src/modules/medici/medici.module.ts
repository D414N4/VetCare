import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Medic } from './medic.entity';
import { MediciService } from './medici.service';
import { MediciController } from './medici.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Medic])],
  providers: [MediciService],
  controllers: [MediciController],
  exports: [TypeOrmModule],
})
export class MediciModule {}
