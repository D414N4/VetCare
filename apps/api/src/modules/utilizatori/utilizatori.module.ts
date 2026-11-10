import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Utilizator } from './utilizator.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Utilizator])],
  exports: [TypeOrmModule],
})
export class UtilizatoriModule {}
