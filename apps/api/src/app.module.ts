import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { validateEnvironment } from './config/configuration';
import { typeormOptions } from './database/typeorm.config';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    TypeOrmModule.forRootAsync({ useFactory: typeormOptions }),
  ],
  controllers: [HealthController],
  providers: [HealthService],
})
export class AppModule {}
