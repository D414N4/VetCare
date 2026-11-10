import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Proprietar } from './proprietar.entity';
import { ProprietariController } from './proprietari.controller';
import { ProprietariService } from './proprietari.service';

@Module({
  imports: [TypeOrmModule.forFeature([Proprietar])],
  controllers: [ProprietariController],
  providers: [ProprietariService],
  exports: [TypeOrmModule],
})
export class ProprietariModule {}
