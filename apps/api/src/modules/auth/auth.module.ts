import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { UtilizatoriModule } from '../utilizatori/utilizatori.module';
import { AuthController } from './auth.controller';
import { AuthService, jwtExpirySeconds } from './auth.service';

@Module({
  imports: [
    UtilizatoriModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: jwtExpirySeconds(config.get<string>('JWT_EXPIRES_IN', '8h')),
          algorithm: 'HS256',
        },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
  ],
  providers: [AuthService],
  controllers: [AuthController],
  exports: [JwtModule],
})
export class AuthModule {}
