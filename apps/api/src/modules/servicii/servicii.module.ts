import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Serviciu } from './serviciu.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Serviciu])],
  exports: [TypeOrmModule],
})
export class ServiciiModule {}
