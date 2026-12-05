import { HttpStatus, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  ATMOS_ERROR_CODES,
  mapWmoCodeToCondition,
  WEATHER_UNITS_BY_SYSTEM,
  type Location,
  type WeatherData,
} from '@atmos/shared';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { CacheService } from '../src/cache/cache.service';
import { AtmosException } from '../src/common/errors/atmos.exception';
import { APP_CONFIG, type AppConfig } from '../src/config/env.config';
import {
  GEOCODING_PROVIDER,
  type GeocodingProvider,
} from '../src/locations/interfaces/geocoding-provider.interface';
import {
  WEATHER_PROVIDER,
  type WeatherProvider,
} from '../src/weather/interfaces/weather-provider.interface';

const SAMPLE_LOCATIONS: Location[] = [
  {
    externalId: 'open-meteo:1248991',
    name: 'Colombo',
    admin1: 'Western Province',
    country: 'Sri Lanka',
    countryCode: 'LK',
    latitude: 6.9271,
    longitude: 79.8612,
    timezone: 'Asia/Colombo',
  },
  {
    externalId: 'open-meteo:2',
    name: 'Colombo',
    admin1: 'Parana',
    country: 'Brazil',
    countryCode: 'BR',
    latitude: -25.2917,
    longitude: -49.2242,
    timezone: 'America/Sao_Paulo',
  },
];

const SAMPLE_WEATHER: WeatherData = {
  location: {
    latitude: 6.9271,
    longitude: 79.8612,
    timezone: 'Asia/Colombo',
    utcOffsetSeconds: 19800,
  },
  units: WEATHER_UNITS_BY_SYSTEM.metric,
  current: {
    observedAt: '2026-08-30T14:15:00+05:30',
    temperature: 29.1,
    feelsLike: 33.2,
    humidity: 78,
    precipitation: 0,
    rain: 0,
    windSpeed: 14.2,
    windDirection: 220,
    windGust: 25.6,
    uvIndex: 6.4,
    condition: mapWmoCodeToCondition(2),
    isDay: true,
  },
  hourly: [
    {
      time: '2026-08-30T15:00:00+05:30',
      temperature: 28.8,
      feelsLike: 32.7,
      humidity: 79,
      precipitation: 0.2,
      precipitationProbability: 35,
      windSpeed: 13.9,
      windDirection: 224,
      windGust: 24.8,
      uvIndex: 4.2,
      condition: mapWmoCodeToCondition(61),
      isDay: true,
    },
  ],
  daily: [
    {
      date: '2026-08-30',
      temperatureMax: 30.4,
      temperatureMin: 25.1,
      apparentTemperatureMax: 35.2,
      apparentTemperatureMin: 28.4,
      precipitationSum: 4.8,
      precipitationProbabilityMax: 70,
      windSpeedMax: 19.4,
      windGustMax: 34.2,
      uvIndexMax: 7.1,
      sunrise: '2026-08-30T06:02:00+05:30',
      sunset: '2026-08-30T18:19:00+05:30',
      condition: mapWmoCodeToCondition(61),
    },
  ],
  generatedAt: '2026-08-30T08:45:12.120Z',
};

describe('Locations & Weather API (integration)', () => {
  let app: INestApplication;
  let previousRateLimitEnabled: string | undefined;
  const mockStore = new Map<string, string>();
  const mockGeocodingProvider: jest.Mocked<GeocodingProvider> = {
    searchLocations: jest.fn(),
  };
  const mockWeatherProvider: jest.Mocked<WeatherProvider> = {
    getCanonicalWeather: jest.fn(),
  };

  beforeAll(async () => {
    previousRateLimitEnabled = process.env.RATE_LIMIT_ENABLED;
    process.env.RATE_LIMIT_ENABLED = 'false';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(GEOCODING_PROVIDER)
      .useValue(mockGeocodingProvider)
      .overrideProvider(WEATHER_PROVIDER)
      .useValue(mockWeatherProvider)
      .compile();

    app = moduleRef.createNestApplication();
    const config = app.get<AppConfig>(APP_CONFIG);
    configureApp(app, config);
    await app.init();

    // Stub Redis client commands in CacheService so this suite runs reliably with or without Docker
    // without leaving a live ioredis TCP handle open on teardown.
    const cache = app.get(CacheService);
    const redisClient = (
      cache as unknown as {
        client: {
          get: jest.Mock;
          set: jest.Mock;
          ping: jest.Mock;
          eval: jest.Mock;
        };
      }
    ).client;
    redisClient.get = jest.fn(async (k: string) => mockStore.get(k) ?? null);
    redisClient.set = jest.fn(async (k: string, v: string) => {
      mockStore.set(k, v);
      return 'OK';
    });
    redisClient.ping = jest.fn(async () => 'PONG');
    redisClient.eval = jest.fn(async () => [1, 60_000]);
  });

  beforeEach(() => {
    mockStore.clear();
    mockGeocodingProvider.searchLocations.mockReset().mockResolvedValue(SAMPLE_LOCATIONS);
    mockWeatherProvider.getCanonicalWeather.mockReset().mockResolvedValue(SAMPLE_WEATHER);
  });

  afterAll(async () => {
    await app.close();
    if (previousRateLimitEnabled === undefined) {
      delete process.env.RATE_LIMIT_ENABLED;
    } else {
      process.env.RATE_LIMIT_ENABLED = previousRateLimitEnabled;
    }
  });

  it('GET /api/v1/locations/search validates query, caches canonical results, and slices limit', async () => {
    const first = await request(app.getHttpServer())
      .get('/api/v1/locations/search?q=Colombo&limit=2')
      .expect(200);

    expect(first.headers['x-cache']).toBe('MISS');
    expect(first.body.data).toHaveLength(2);

    const second = await request(app.getHttpServer())
      .get('/api/v1/locations/search?q=colombo&limit=1')
      .expect(200);

    expect(second.headers['x-cache']).toBe('HIT');
    expect(second.body.data).toHaveLength(1);
    expect(mockGeocodingProvider.searchLocations).toHaveBeenCalledTimes(1);
  });

  it('rejects unknown query params with 400 and invalid values with 422', async () => {
    const unknownRes = await request(app.getHttpServer())
      .get('/api/v1/weather?latitude=6.9271&longitude=79.8612&foo=bar')
      .expect(400)
      .expect('Content-Type', /application\/problem\+json/);
    expect(unknownRes.body.code).toBe('MALFORMED_REQUEST');

    const invalidRes = await request(app.getHttpServer())
      .get('/api/v1/weather?latitude=120&longitude=79.8612')
      .expect(422)
      .expect('Content-Type', /application\/problem\+json/);
    expect(invalidRes.body.code).toBe('VALIDATION_ERROR');
    expect(invalidRes.body.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'latitude' })]),
    );
  });

  it('GET /api/v1/weather caches canonical metric forecast and projects imperial on HIT', async () => {
    const res1 = await request(app.getHttpServer())
      .get('/api/v1/weather?latitude=6.9271&longitude=79.8612&units=metric&forecastDays=7')
      .expect(200);
    expect(res1.headers['x-cache']).toBe('MISS');
    expect(res1.body.data.units.temperature).toBe('°C');
    expect(res1.body.data.current.uvIndex).toBe(6.4);

    const res2 = await request(app.getHttpServer())
      .get('/api/v1/weather?latitude=6.9271&longitude=79.8612&units=imperial&forecastDays=1')
      .expect(200);
    expect(res2.headers['x-cache']).toBe('HIT');
    expect(res2.body.data.units.temperature).toBe('°F');
    expect(res2.body.data.current.temperature).toBe(84.4);
    expect(mockWeatherProvider.getCanonicalWeather).toHaveBeenCalledTimes(1);
  });

  it('returns 504 PROVIDER_TIMEOUT on hard cache miss when upstream times out', async () => {
    mockWeatherProvider.getCanonicalWeather.mockRejectedValueOnce(
      new AtmosException({
        status: HttpStatus.GATEWAY_TIMEOUT,
        code: ATMOS_ERROR_CODES.PROVIDER_TIMEOUT,
        title: 'Upstream provider timeout',
        detail: 'Weather provider did not respond in time.',
      }),
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/weather?latitude=6.9271&longitude=79.8612')
      .expect(504)
      .expect('Content-Type', /application\/problem\+json/);

    expect(res.body.code).toBe('PROVIDER_TIMEOUT');
  });
});
