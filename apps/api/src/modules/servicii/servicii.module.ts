import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Serviciu } from './serviciu.entity';
import { ServiciiController } from './servicii.controller';
import { ServiciiService } from './servicii.service';

@Module({
  imports: [TypeOrmModule.forFeature([Serviciu])],
  controllers: [ServiciiController],
  providers: [ServiciiService],
  exports: [TypeOrmModule],
})
export class ServiciiModule {}
