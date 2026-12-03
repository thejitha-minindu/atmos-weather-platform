import { describe, expect, it } from 'vitest';
import {
  celsiusToFahrenheit,
  formatCoordinateKey,
  kmhToMph,
  mapWmoCodeToCondition,
  mmToInches,
  normalizeWindDirection,
  projectCanonicalWeather,
  WEATHER_UNITS_BY_SYSTEM,
  type WeatherData,
} from '../src';

describe('shared units & canonical weather projection', () => {
  it('converts metric units accurately', () => {
    expect(celsiusToFahrenheit(0)).toBe(32);
    expect(celsiusToFahrenheit(100)).toBe(212);
    expect(celsiusToFahrenheit(29.1)).toBe(84.4);
    expect(kmhToMph(100)).toBe(62.1);
    expect(mmToInches(25.4)).toBe(1);
    expect(mmToInches(4.8)).toBe(0.19);
  });

  it('normalizes coordinates and avoids negative zero', () => {
    expect(formatCoordinateKey(-0.00001)).toBe('0.0000');
    expect(formatCoordinateKey(6.92714)).toBe('6.9271');
    expect(formatCoordinateKey(-33.86889)).toBe('-33.8689');
  });

  it('normalizes wind direction to [0, 360)', () => {
    expect(normalizeWindDirection(360)).toBe(0);
    expect(normalizeWindDirection(-10)).toBe(350);
    expect(normalizeWindDirection(220)).toBe(220);
  });

  it('maps WMO weather codes and handles unknown codes gracefully', () => {
    expect(mapWmoCodeToCondition(0)).toEqual({ code: 0, key: 'clear', label: 'Clear sky' });
    expect(mapWmoCodeToCondition(61)).toEqual({ code: 61, key: 'rain', label: 'Slight rain' });
    expect(mapWmoCodeToCondition(999)).toEqual({
      code: 999,
      key: 'unknown',
      label: 'Unknown conditions',
    });
  });

  it('slices daily and matching hourly entries and converts to imperial deterministically', () => {
    const canonical: WeatherData = {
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
        humidity: 75,
        precipitation: 2.54,
        rain: 2.54,
        windSpeed: 10,
        windDirection: 180,
        windGust: 20,
        uvIndex: 7.2,
        condition: mapWmoCodeToCondition(2),
        isDay: true,
      },
      hourly: [
        {
          time: '2026-08-30T15:00:00+05:30',
          temperature: 30,
          feelsLike: 33,
          humidity: 76,
          precipitation: 0,
          precipitationProbability: 20,
          windSpeed: 10,
          windDirection: 180,
          windGust: 20,
          uvIndex: 5,
          condition: mapWmoCodeToCondition(2),
          isDay: true,
        },
        {
          time: '2026-08-31T09:00:00+05:30',
          temperature: 28,
          feelsLike: 31,
          humidity: 80,
          precipitation: 5.08,
          precipitationProbability: 60,
          windSpeed: 12,
          windDirection: 190,
          windGust: 22,
          uvIndex: 6,
          condition: mapWmoCodeToCondition(61),
          isDay: true,
        },
      ],
      daily: [
        {
          date: '2026-08-30',
          temperatureMax: 31,
          temperatureMin: 25,
          apparentTemperatureMax: 35,
          apparentTemperatureMin: 28,
          precipitationSum: 2.54,
          precipitationProbabilityMax: 40,
          windSpeedMax: 15,
          windGustMax: 25,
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

    const projected = projectCanonicalWeather(canonical, {
      units: 'imperial',
      forecastDays: 1,
      requestedLatitude: 6.927123,
      requestedLongitude: 79.861234,
    });

    expect(projected.units).toEqual(WEATHER_UNITS_BY_SYSTEM.imperial);
    expect(projected.location.latitude).toBe(6.927123);
    expect(projected.daily).toHaveLength(1);
    expect(projected.hourly).toHaveLength(1);
    expect(projected.current.temperature).toBe(86);
    expect(projected.current.precipitation).toBe(0.1);
    expect(projected.current.windSpeed).toBe(6.2);
    expect(projected.current.uvIndex).toBe(7.2);
  });
});
