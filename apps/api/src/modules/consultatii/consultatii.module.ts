import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Consultatie } from './consultatie.entity';
import { Prescriptie } from './prescriptie.entity';
import { ServiciuPrestat } from './serviciu-prestat.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Consultatie, ServiciuPrestat, Prescriptie])],
  exports: [TypeOrmModule],
})
export class ConsultatiiModule {}
