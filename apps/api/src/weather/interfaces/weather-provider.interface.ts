import type { WeatherData } from '@atmos/shared';

export interface CanonicalWeatherFetchParams {
  latitude: number;
  longitude: number;
  timezone: string;
}

export interface WeatherProvider {
  getCanonicalWeather(params: CanonicalWeatherFetchParams): Promise<WeatherData>;
}

export const WEATHER_PROVIDER = Symbol('WEATHER_PROVIDER');
