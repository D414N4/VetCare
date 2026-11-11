import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Programare } from './programare.entity';
import { ProgramariService } from './programari.service';
import { ProgramariController } from './programari.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Programare])],
  controllers: [ProgramariController],
  providers: [ProgramariService],
  exports: [TypeOrmModule, ProgramariService],
})
export class ProgramariModule {}
