import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Specie } from './specie.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Specie])],
  exports: [TypeOrmModule],
})
export class SpeciiModule {}
