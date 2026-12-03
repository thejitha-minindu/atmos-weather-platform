import { Inject, Injectable } from '@nestjs/common';
import {
  formatCoordinateKey,
  normalizeCoordinate,
  projectCanonicalWeather,
  type WeatherData,
} from '@atmos/shared';
import { type CacheResolutionStatus, CacheService } from '../cache/cache.service';
import { APP_CONFIG, type AppConfig } from '../config/env.config';
import { MetricsService } from '../observability/metrics.service';
import type { GetWeatherQueryDto } from './dto/get-weather.query.dto';
import {
  WEATHER_PROVIDER,
  type WeatherProvider,
} from './interfaces/weather-provider.interface';

export interface WeatherServiceResult {
  weather: WeatherData;
  cacheStatus: CacheResolutionStatus;
  providerDurationMs?: number;
}

@Injectable()
export class WeatherService {
  constructor(
    @Inject(WEATHER_PROVIDER) private readonly weatherProvider: WeatherProvider,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly cache: CacheService,
    private readonly metrics: MetricsService,
  ) {}

  async getWeather(query: GetWeatherQueryDto): Promise<WeatherServiceResult> {
    const normalizedLat = normalizeCoordinate(query.latitude, 4);
    const normalizedLon = normalizeCoordinate(query.longitude, 4);
    const timezone = query.timezone ?? 'auto';
    const units = query.units ?? 'metric';
    const forecastDays = query.forecastDays ?? 7;

    const cacheKey = `weather:v1:${formatCoordinateKey(normalizedLat)}:${formatCoordinateKey(normalizedLon)}:${timezone}`;

    const cached = await this.cache.getOrFetch<WeatherData>({
      key: cacheKey,
      freshTtlSeconds: this.config.WEATHER_CACHE_FRESH_TTL_SECONDS,
      staleTtlSeconds: this.config.WEATHER_CACHE_STALE_TTL_SECONDS,
      fetcher: () =>
        this.weatherProvider.getCanonicalWeather({
          latitude: normalizedLat,
          longitude: normalizedLon,
          timezone,
        }),
    });

    this.metrics.recordCacheResult(cached.status);

    const projected = projectCanonicalWeather(cached.value, {
      units,
      forecastDays,
      requestedLatitude: query.latitude,
      requestedLongitude: query.longitude,
    });

    return {
      weather: projected,
      cacheStatus: cached.status,
      providerDurationMs: cached.providerDurationMs,
    };
  }
}
