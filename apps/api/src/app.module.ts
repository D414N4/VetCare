import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_GUARD } from '@nestjs/core';
import { clinicaConfig } from './config/clinica.config';
import { validateEnvironment } from './config/configuration';
import { typeormOptions } from './database/typeorm.config';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';
import { AnimaleModule } from './modules/animale/animale.module';
import { ConsultatiiModule } from './modules/consultatii/consultatii.module';
import { FacturiModule } from './modules/facturi/facturi.module';
import { RapoarteModule } from './modules/rapoarte/rapoarte.module';
import { MedicamenteModule } from './modules/medicamente/medicamente.module';
import { MediciModule } from './modules/medici/medici.module';
import { ProgramariModule } from './modules/programari/programari.module';
import { ProprietariModule } from './modules/proprietari/proprietari.module';
import { ServiciiModule } from './modules/servicii/servicii.module';
import { SpeciiModule } from './modules/specii/specii.module';
import { UtilizatoriModule } from './modules/utilizatori/utilizatori.module';
import { VaccinariModule } from './modules/vaccinari/vaccinari.module';
import { AuthModule } from './modules/auth/auth.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment, load: [clinicaConfig] }),
    TypeOrmModule.forRootAsync({ useFactory: typeormOptions }),
    AuthModule,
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
    RapoarteModule,
  ],
  controllers: [HealthController],
  providers: [
    HealthService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
