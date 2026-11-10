import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Proprietar } from './proprietar.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Proprietar])],
  exports: [TypeOrmModule],
})
export class ProprietariModule {}
