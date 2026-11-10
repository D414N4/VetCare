import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Programare } from './programare.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Programare])],
  exports: [TypeOrmModule],
})
export class ProgramariModule {}
