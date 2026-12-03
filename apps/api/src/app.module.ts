import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { AuthModule } from './auth/auth.module';
import { CacheModule } from './cache/cache.module';
import { OptionalJwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RateLimitGuard } from './common/guards/rate-limit.guard';
import type { AtmosRequest } from './common/types/request.types';
import { ConfigModule } from './config/config.module';
import { APP_CONFIG, type AppConfig } from './config/env.config';
import { DatabaseModule } from './database/database.module';
import { FavoritesModule } from './favorites/favorites.module';
import { HealthModule } from './health/health.module';
import { HistoryModule } from './history/history.module';
import { LocationsModule } from './locations/locations.module';
import { ObservabilityModule } from './observability/observability.module';
import { RequestMetricsInterceptor } from './observability/request-metrics.interceptor';
import { PreferencesModule } from './preferences/preferences.module';
import { UsersModule } from './users/users.module';
import { WeatherModule } from './weather/weather.module';

@Module({
  imports: [
    ConfigModule,
    LoggerModule.forRootAsync({
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({
        pinoHttp: {
          level: config.NODE_ENV === 'test' ? 'silent' : config.LOG_LEVEL,
          autoLogging: false,
          customProps: (req) => ({
            requestId: (req as AtmosRequest).requestId,
          }),
          redact: {
            paths: [
              'req.headers.authorization',
              'req.headers.cookie',
              'res.headers["set-cookie"]',
              'password',
              '*.password',
              'accessToken',
              'refreshToken',
            ],
            censor: '[REDACTED]',
          },
          ...(config.NODE_ENV === 'development'
            ? {
                transport: {
                  target: 'pino-pretty',
                  options: { singleLine: true, colorize: true },
                },
              }
            : {}),
        },
      }),
    }),
    DatabaseModule,
    CacheModule,
    ObservabilityModule,
    HealthModule,
    LocationsModule,
    WeatherModule,
    AuthModule,
    UsersModule,
    FavoritesModule,
    HistoryModule,
    PreferencesModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: OptionalJwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: RequestMetricsInterceptor,
    },
  ],
})
export class AppModule {}
