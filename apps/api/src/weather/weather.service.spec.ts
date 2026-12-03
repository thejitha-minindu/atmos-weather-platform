import {
  mapWmoCodeToCondition,
  WEATHER_UNITS_BY_SYSTEM,
  type WeatherData,
} from '@atmos/shared';
import { CacheService } from '../cache/cache.service';
import { loadAppConfig } from '../config/env.config';
import { MetricsService } from '../observability/metrics.service';
import type { WeatherProvider } from './interfaces/weather-provider.interface';
import { WeatherService } from './weather.service';

function makeCanonicalWeather(): WeatherData {
  return {
    location: {
      latitude: 6.9271,
      longitude: 79.8612,
      timezone: 'Asia/Colombo',
      utcOffsetSeconds: 19800,
    },
    units: WEATHER_UNITS_BY_SYSTEM.metric,
    current: {
      observedAt: '2026-08-30T14:00:00+05:30',
      temperature: 30,
      feelsLike: 34,
      humidity: 78,
      precipitation: 0,
      rain: 0,
      windSpeed: 14,
      windDirection: 220,
      windGust: 24,
      uvIndex: 6.5,
      condition: mapWmoCodeToCondition(2),
      isDay: true,
    },
    hourly: Array.from({ length: 48 }, (_, idx) => {
      const day = idx < 24 ? '2026-08-30' : '2026-08-31';
      const hour = String(idx % 24).padStart(2, '0');
      return {
        time: `${day}T${hour}:00:00+05:30`,
        temperature: 28,
        feelsLike: 31,
        humidity: 75,
        precipitation: 0,
        precipitationProbability: 30,
        windSpeed: 10,
        windDirection: 200,
        windGust: 18,
        uvIndex: 4,
        condition: mapWmoCodeToCondition(2),
        isDay: idx % 24 >= 6 && idx % 24 <= 18,
      };
    }),
    daily: [
      {
        date: '2026-08-30',
        temperatureMax: 31,
        temperatureMin: 25,
        apparentTemperatureMax: 35,
        apparentTemperatureMin: 28,
        precipitationSum: 2.54,
        precipitationProbabilityMax: 50,
        windSpeedMax: 16,
        windGustMax: 26,
        uvIndexMax: 8,
        sunrise: '2026-08-30T06:02:00+05:30',
        sunset: '2026-08-30T18:19:00+05:30',
        condition: mapWmoCodeToCondition(2),
      },
      {
        date: '2026-08-31',
        temperatureMax: 29,
        temperatureMin: 24,
        apparentTemperatureMax: 33,
        apparentTemperatureMin: 27,
        precipitationSum: 5.08,
        precipitationProbabilityMax: 70,
        windSpeedMax: 18,
        windGustMax: 30,
        uvIndexMax: 7,
        sunrise: '2026-08-31T06:02:00+05:30',
        sunset: '2026-08-31T18:19:00+05:30',
        condition: mapWmoCodeToCondition(61),
      },
    ],
    generatedAt: '2026-08-30T08:45:00.000Z',
  };
}

describe('WeatherService (canonical caching)', () => {
  it('shares one canonical Redis cache entry across metric/imperial and different forecastDays', async () => {
    const config = loadAppConfig({ NODE_ENV: 'test' });
    const cache = new CacheService(config);
    const store = new Map<string, string>();
    const redisClient = (
      cache as unknown as {
        client: { get: jest.Mock; set: jest.Mock; quit: jest.Mock; disconnect: jest.Mock };
      }
    ).client;
    redisClient.get = jest.fn(async (k: string) => store.get(k) ?? null);
    redisClient.set = jest.fn(async (k: string, v: string) => {
      store.set(k, v);
      return 'OK';
    });
    redisClient.quit = jest.fn(async () => 'OK');
    redisClient.disconnect = jest.fn();

    const provider: WeatherProvider = {
      getCanonicalWeather: jest.fn(async () => makeCanonicalWeather()),
    };
    const metrics = new MetricsService();
    const service = new WeatherService(provider, config, cache, metrics);

    const first = await service.getWeather({
      latitude: 6.92711,
      longitude: 79.86122,
      units: 'metric',
      forecastDays: 2,
      timezone: 'auto',
    });
    expect(first.cacheStatus).toBe('MISS');
    expect(first.weather.units.temperature).toBe('°C');
    expect(first.weather.daily).toHaveLength(2);
    expect(first.weather.hourly).toHaveLength(48);

    // Slightly different 5th decimal + imperial + 1 day should HIT the exact same canonical cache key
    const second = await service.getWeather({
      latitude: 6.92714,
      longitude: 79.86121,
      units: 'imperial',
      forecastDays: 1,
      timezone: 'auto',
    });
    expect(second.cacheStatus).toBe('HIT');
    expect(second.weather.units.temperature).toBe('°F');
    expect(second.weather.current.temperature).toBe(86);
    expect(second.weather.daily).toHaveLength(1);
    expect(second.weather.hourly).toHaveLength(24);
    expect(provider.getCanonicalWeather).toHaveBeenCalledTimes(1);

    await cache.onModuleDestroy();
  });
});
