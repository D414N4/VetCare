import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Consultatie } from './consultatie.entity';
import { Prescriptie } from './prescriptie.entity';
import { ServiciuPrestat } from './serviciu-prestat.entity';
import { ConsultatiiController } from './consultatii.controller';
import { ConsultatiiService } from './consultatii.service';

@Module({
  imports: [TypeOrmModule.forFeature([Consultatie, ServiciuPrestat, Prescriptie])],
  controllers: [ConsultatiiController],
  providers: [ConsultatiiService],
  exports: [TypeOrmModule, ConsultatiiService],
})
export class ConsultatiiModule {}
