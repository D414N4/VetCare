import './pg-types';
import 'reflect-metadata';
import { ConfigModule } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { validateEnvironment } from '../config/configuration';
import { typeormOptions } from './typeorm.config';

void ConfigModule.forRoot({ validate: validateEnvironment });

export const AppDataSource = new DataSource(typeormOptions());
