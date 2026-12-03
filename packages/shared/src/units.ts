import type { UnitsSystem, WeatherData, WeatherUnits } from './types';

export const WEATHER_UNITS_BY_SYSTEM: Readonly<Record<UnitsSystem, WeatherUnits>> = {
  metric: {
    temperature: '°C',
    windSpeed: 'km/h',
    precipitation: 'mm',
  },
  imperial: {
    temperature: '°F',
    windSpeed: 'mph',
    precipitation: 'in',
  },
};

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function normalizeCoordinate(value: number, decimals = 4): number {
  return roundTo(value, decimals);
}

export function formatCoordinateKey(value: number): string {
  const normalized = normalizeCoordinate(value, 4);
  return normalized.toFixed(4);
}

export function celsiusToFahrenheit(celsius: number): number {
  return roundTo((celsius * 9) / 5 + 32, 1);
}

export function kmhToMph(kmh: number): number {
  return roundTo(kmh * 0.6213711922, 1);
}

export function mmToInches(mm: number): number {
  return roundTo(mm / 25.4, 2);
}

export function clampPercentage(value: number): number {
  return Math.max(0, Math.min(100, roundTo(value, 0)));
}

export function normalizeWindDirection(degrees: number): number {
  const mod = ((Math.round(degrees) % 360) + 360) % 360;
  return mod === 360 ? 0 : mod;
}

/**
 * Projects a canonical 16-day metric WeatherData payload into the caller's requested
 * forecastDays (1..16) and units ('metric' | 'imperial') while preserving validated
 * display coordinates.
 */
export function projectCanonicalWeather(
  canonical: WeatherData,
  options: {
    units: UnitsSystem;
    forecastDays: number;
    requestedLatitude?: number;
    requestedLongitude?: number;
  },
): WeatherData {
  const clampedDays = Math.max(1, Math.min(16, Math.trunc(options.forecastDays)));
  const slicedDaily = canonical.daily.slice(0, clampedDays);
  const allowedDates = new Set(slicedDaily.map((d) => d.date));
  const slicedHourly = canonical.hourly.filter((h) => allowedDates.has(h.time.slice(0, 10)));

  const location = {
    ...canonical.location,
    latitude: options.requestedLatitude ?? canonical.location.latitude,
    longitude: options.requestedLongitude ?? canonical.location.longitude,
  };

  if (options.units === 'metric') {
    return {
      ...canonical,
      location,
      units: WEATHER_UNITS_BY_SYSTEM.metric,
      hourly: slicedHourly,
      daily: slicedDaily,
    };
  }

  return {
    location,
    units: WEATHER_UNITS_BY_SYSTEM.imperial,
    generatedAt: canonical.generatedAt,
    current: {
      ...canonical.current,
      temperature: celsiusToFahrenheit(canonical.current.temperature),
      feelsLike: celsiusToFahrenheit(canonical.current.feelsLike),
      precipitation: mmToInches(canonical.current.precipitation),
      rain: mmToInches(canonical.current.rain),
      windSpeed: kmhToMph(canonical.current.windSpeed),
      windGust: kmhToMph(canonical.current.windGust),
    },
    hourly: slicedHourly.map((item) => ({
      ...item,
      temperature: celsiusToFahrenheit(item.temperature),
      feelsLike: celsiusToFahrenheit(item.feelsLike),
      precipitation: mmToInches(item.precipitation),
      windSpeed: kmhToMph(item.windSpeed),
      windGust: kmhToMph(item.windGust),
    })),
    daily: slicedDaily.map((item) => ({
      ...item,
      temperatureMax: celsiusToFahrenheit(item.temperatureMax),
      temperatureMin: celsiusToFahrenheit(item.temperatureMin),
      apparentTemperatureMax: celsiusToFahrenheit(item.apparentTemperatureMax),
      apparentTemperatureMin: celsiusToFahrenheit(item.apparentTemperatureMin),
      precipitationSum: mmToInches(item.precipitationSum),
      windSpeedMax: kmhToMph(item.windSpeedMax),
      windGustMax: kmhToMph(item.windGustMax),
    })),
  };
}
