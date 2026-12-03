import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import {
  ATMOS_ERROR_CODES,
  clampPercentage,
  mapWmoCodeToCondition,
  normalizeWindDirection,
  roundTo,
  WEATHER_UNITS_BY_SYSTEM,
  type DailyWeather,
  type HourlyWeather,
  type WeatherData,
} from '@atmos/shared';
import { AtmosException } from '../../common/errors/atmos.exception';
import { APP_CONFIG, type AppConfig } from '../../config/env.config';
import type {
  CanonicalWeatherFetchParams,
  WeatherProvider,
} from '../../weather/interfaces/weather-provider.interface';
import { OpenMeteoHttpClient } from './open-meteo.http';
import { openMeteoForecastResponseSchema } from './open-meteo.schemas';

export function formatUtcOffset(utcOffsetSeconds: number): string {
  if (utcOffsetSeconds === 0) return 'Z';
  const sign = utcOffsetSeconds >= 0 ? '+' : '-';
  const abs = Math.abs(utcOffsetSeconds);
  const hours = Math.floor(abs / 3600);
  const minutes = Math.floor((abs % 3600) / 60);
  return `${sign}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function normalizeLocalIsoTimestamp(raw: string, utcOffsetSeconds: number): string {
  if (/[zZ]|[+-]\d{2}:\d{2}$/.test(raw)) {
    return raw;
  }
  const withSeconds = raw.length === 16 ? `${raw}:00` : raw;
  return `${withSeconds}${formatUtcOffset(utcOffsetSeconds)}`;
}

@Injectable()
export class OpenMeteoWeatherProvider implements WeatherProvider {
  private readonly logger = new Logger(OpenMeteoWeatherProvider.name);

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly http: OpenMeteoHttpClient,
  ) {}

  async getCanonicalWeather(params: CanonicalWeatherFetchParams): Promise<WeatherData> {
    const baseUrl = this.config.OPEN_METEO_FORECAST_BASE_URL.replace(/\/+$/, '');
    const url = new URL(`${baseUrl}/forecast`);
    url.searchParams.set('latitude', String(params.latitude));
    url.searchParams.set('longitude', String(params.longitude));
    url.searchParams.set('timezone', params.timezone);
    url.searchParams.set('forecast_days', '16');
    url.searchParams.set('temperature_unit', 'celsius');
    url.searchParams.set('wind_speed_unit', 'kmh');
    url.searchParams.set('precipitation_unit', 'mm');
    url.searchParams.set(
      'current',
      [
        'temperature_2m',
        'relative_humidity_2m',
        'apparent_temperature',
        'is_day',
        'precipitation',
        'rain',
        'weather_code',
        'wind_speed_10m',
        'wind_direction_10m',
        'wind_gusts_10m',
        'uv_index',
      ].join(','),
    );
    url.searchParams.set(
      'hourly',
      [
        'temperature_2m',
        'relative_humidity_2m',
        'apparent_temperature',
        'precipitation_probability',
        'precipitation',
        'weather_code',
        'wind_speed_10m',
        'wind_direction_10m',
        'wind_gusts_10m',
        'uv_index',
        'is_day',
      ].join(','),
    );
    url.searchParams.set(
      'daily',
      [
        'weather_code',
        'temperature_2m_max',
        'temperature_2m_min',
        'apparent_temperature_max',
        'apparent_temperature_min',
        'sunrise',
        'sunset',
        'uv_index_max',
        'precipitation_sum',
        'precipitation_probability_max',
        'wind_speed_10m_max',
        'wind_gusts_10m_max',
      ].join(','),
    );

    const raw = await this.http.getJson(
      url,
      ATMOS_ERROR_CODES.WEATHER_PROVIDER_ERROR,
      'Weather provider',
    );

    const parsed = openMeteoForecastResponseSchema.safeParse(raw);
    if (!parsed.success) {
      this.logger.warn(
        { issues: parsed.error.issues.slice(0, 3) },
        'Open-Meteo forecast payload failed schema validation',
      );
      throw new AtmosException({
        status: HttpStatus.BAD_GATEWAY,
        code: ATMOS_ERROR_CODES.WEATHER_PROVIDER_ERROR,
        title: 'Invalid weather response',
        detail: 'Weather provider returned an unexpected payload.',
      });
    }

    const data = parsed.data;
    const offset = data.utc_offset_seconds;

    const hourlyCount = data.hourly.time.length;
    const hourly: HourlyWeather[] = [];
    for (let i = 0; i < hourlyCount; i += 1) {
      const time = data.hourly.time[i];
      const temp = data.hourly.temperature_2m[i];
      const feelsLike = data.hourly.apparent_temperature[i];
      const humidity = data.hourly.relative_humidity_2m[i];
      const precipitation = data.hourly.precipitation[i];
      const windSpeed = data.hourly.wind_speed_10m[i];
      const windDirection = data.hourly.wind_direction_10m[i];
      const windGust = data.hourly.wind_gusts_10m[i];
      const weatherCode = data.hourly.weather_code[i];
      const isDay = data.hourly.is_day[i];

      if (
        time === undefined ||
        temp === undefined ||
        feelsLike === undefined ||
        humidity === undefined ||
        precipitation === undefined ||
        windSpeed === undefined ||
        windDirection === undefined ||
        windGust === undefined ||
        weatherCode === undefined ||
        isDay === undefined
      ) {
        throw new AtmosException({
          status: HttpStatus.BAD_GATEWAY,
          code: ATMOS_ERROR_CODES.WEATHER_PROVIDER_ERROR,
          title: 'Invalid weather response',
          detail: 'Weather provider returned incomplete hourly forecast arrays.',
        });
      }

      const rawProb = data.hourly.precipitation_probability?.[i];
      const rawUv = data.hourly.uv_index?.[i];

      hourly.push({
        time: normalizeLocalIsoTimestamp(time, offset),
        temperature: roundTo(temp, 1),
        feelsLike: roundTo(feelsLike, 1),
        humidity: clampPercentage(humidity),
        precipitation: roundTo(precipitation, 2),
        precipitationProbability:
          rawProb === undefined || rawProb === null ? null : clampPercentage(rawProb),
        windSpeed: roundTo(windSpeed, 1),
        windDirection: normalizeWindDirection(windDirection),
        windGust: roundTo(windGust, 1),
        uvIndex: rawUv === undefined || rawUv === null ? null : roundTo(rawUv, 1),
        condition: mapWmoCodeToCondition(weatherCode),
        isDay: isDay === 1,
      });
    }

    const dailyCount = data.daily.time.length;
    const daily: DailyWeather[] = [];
    for (let i = 0; i < dailyCount; i += 1) {
      const date = data.daily.time[i];
      const tempMax = data.daily.temperature_2m_max[i];
      const tempMin = data.daily.temperature_2m_min[i];
      const appMax = data.daily.apparent_temperature_max[i];
      const appMin = data.daily.apparent_temperature_min[i];
      const precipSum = data.daily.precipitation_sum[i];
      const windMax = data.daily.wind_speed_10m_max[i];
      const gustMax = data.daily.wind_gusts_10m_max[i];
      const sunrise = data.daily.sunrise[i];
      const sunset = data.daily.sunset[i];
      const weatherCode = data.daily.weather_code[i];

      if (
        date === undefined ||
        tempMax === undefined ||
        tempMin === undefined ||
        appMax === undefined ||
        appMin === undefined ||
        precipSum === undefined ||
        windMax === undefined ||
        gustMax === undefined ||
        sunrise === undefined ||
        sunset === undefined ||
        weatherCode === undefined
      ) {
        throw new AtmosException({
          status: HttpStatus.BAD_GATEWAY,
          code: ATMOS_ERROR_CODES.WEATHER_PROVIDER_ERROR,
          title: 'Invalid weather response',
          detail: 'Weather provider returned incomplete daily forecast arrays.',
        });
      }

      const rawProbMax = data.daily.precipitation_probability_max?.[i];
      const rawUvMax = data.daily.uv_index_max?.[i];

      daily.push({
        date,
        temperatureMax: roundTo(tempMax, 1),
        temperatureMin: roundTo(tempMin, 1),
        apparentTemperatureMax: roundTo(appMax, 1),
        apparentTemperatureMin: roundTo(appMin, 1),
        precipitationSum: roundTo(precipSum, 2),
        precipitationProbabilityMax:
          rawProbMax === undefined || rawProbMax === null ? null : clampPercentage(rawProbMax),
        windSpeedMax: roundTo(windMax, 1),
        windGustMax: roundTo(gustMax, 1),
        uvIndexMax: rawUvMax === undefined || rawUvMax === null ? null : roundTo(rawUvMax, 1),
        sunrise: normalizeLocalIsoTimestamp(sunrise, offset),
        sunset: normalizeLocalIsoTimestamp(sunset, offset),
        condition: mapWmoCodeToCondition(weatherCode),
      });
    }

    const currentUv = data.current.uv_index;

    return {
      location: {
        latitude: data.latitude,
        longitude: data.longitude,
        timezone: data.timezone,
        utcOffsetSeconds: offset,
      },
      units: WEATHER_UNITS_BY_SYSTEM.metric,
      current: {
        observedAt: normalizeLocalIsoTimestamp(data.current.time, offset),
        temperature: roundTo(data.current.temperature_2m, 1),
        feelsLike: roundTo(data.current.apparent_temperature, 1),
        humidity: clampPercentage(data.current.relative_humidity_2m),
        precipitation: roundTo(data.current.precipitation, 2),
        rain: roundTo(data.current.rain, 2),
        windSpeed: roundTo(data.current.wind_speed_10m, 1),
        windDirection: normalizeWindDirection(data.current.wind_direction_10m),
        windGust: roundTo(data.current.wind_gusts_10m, 1),
        uvIndex: currentUv === undefined || currentUv === null ? null : roundTo(currentUv, 1),
        condition: mapWmoCodeToCondition(data.current.weather_code),
        isDay: data.current.is_day === 1,
      },
      hourly,
      daily,
      generatedAt: new Date().toISOString(),
    };
  }
}
