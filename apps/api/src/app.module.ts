import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { validateEnvironment } from './config/configuration';
import { typeormOptions } from './database/typeorm.config';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';
import { AnimaleModule } from './modules/animale/animale.module';
import { ConsultatiiModule } from './modules/consultatii/consultatii.module';
import { FacturiModule } from './modules/facturi/facturi.module';
import { MedicamenteModule } from './modules/medicamente/medicamente.module';
import { MediciModule } from './modules/medici/medici.module';
import { ProgramariModule } from './modules/programari/programari.module';
import { ProprietariModule } from './modules/proprietari/proprietari.module';
import { ServiciiModule } from './modules/servicii/servicii.module';
import { SpeciiModule } from './modules/specii/specii.module';
import { UtilizatoriModule } from './modules/utilizatori/utilizatori.module';
import { VaccinariModule } from './modules/vaccinari/vaccinari.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    TypeOrmModule.forRootAsync({ useFactory: typeormOptions }),
    UtilizatoriModule,
    ProprietariModule,
    SpeciiModule,
    AnimaleModule,
    MediciModule,
    ServiciiModule,
    MedicamenteModule,
    ProgramariModule,
    ConsultatiiModule,
    VaccinariModule,
    FacturiModule,
  ],
  controllers: [HealthController],
  providers: [HealthService],
})
export class AppModule {}
