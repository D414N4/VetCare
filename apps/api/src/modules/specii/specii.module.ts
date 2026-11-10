import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Specie } from './specie.entity';
import { SpeciiController } from './specii.controller';
import { SpeciiService } from './specii.service';

@Module({
  imports: [TypeOrmModule.forFeature([Specie])],
  controllers: [SpeciiController],
  providers: [SpeciiService],
  exports: [TypeOrmModule],
})
export class SpeciiModule {}
