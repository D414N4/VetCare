import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Animal } from './animal.entity';
import { AnimaleController } from './animale.controller';
import { AnimaleService } from './animale.service';

@Module({
  imports: [TypeOrmModule.forFeature([Animal])],
  controllers: [AnimaleController],
  providers: [AnimaleService],
  exports: [TypeOrmModule],
})
export class AnimaleModule {}
