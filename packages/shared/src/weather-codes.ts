import type { WeatherCondition } from './types';

const WMO_CONDITIONS: Readonly<Record<number, Omit<WeatherCondition, 'code'>>> = {
  0: { key: 'clear', label: 'Clear sky' },
  1: { key: 'mainly-clear', label: 'Mainly clear' },
  2: { key: 'partly-cloudy', label: 'Partly cloudy' },
  3: { key: 'overcast', label: 'Overcast' },
  45: { key: 'fog', label: 'Fog' },
  48: { key: 'fog', label: 'Depositing rime fog' },
  51: { key: 'drizzle', label: 'Light drizzle' },
  53: { key: 'drizzle', label: 'Moderate drizzle' },
  55: { key: 'drizzle', label: 'Dense drizzle' },
  56: { key: 'freezing-drizzle', label: 'Light freezing drizzle' },
  57: { key: 'freezing-drizzle', label: 'Dense freezing drizzle' },
  61: { key: 'rain', label: 'Slight rain' },
  63: { key: 'rain', label: 'Moderate rain' },
  65: { key: 'rain', label: 'Heavy rain' },
  66: { key: 'freezing-rain', label: 'Light freezing rain' },
  67: { key: 'freezing-rain', label: 'Heavy freezing rain' },
  71: { key: 'snow', label: 'Slight snowfall' },
  73: { key: 'snow', label: 'Moderate snowfall' },
  75: { key: 'snow', label: 'Heavy snowfall' },
  77: { key: 'snow', label: 'Snow grains' },
  80: { key: 'rain-showers', label: 'Slight rain showers' },
  81: { key: 'rain-showers', label: 'Moderate rain showers' },
  82: { key: 'rain-showers', label: 'Violent rain showers' },
  85: { key: 'snow-showers', label: 'Slight snow showers' },
  86: { key: 'snow-showers', label: 'Heavy snow showers' },
  95: { key: 'thunderstorm', label: 'Thunderstorm' },
  96: { key: 'thunderstorm-hail', label: 'Thunderstorm with slight hail' },
  99: { key: 'thunderstorm-hail', label: 'Thunderstorm with heavy hail' },
};

export function mapWmoCodeToCondition(code: number): WeatherCondition {
  const mapped = WMO_CONDITIONS[code];
  if (!mapped) {
    return { code, key: 'unknown', label: 'Unknown conditions' };
  }
  return { code, key: mapped.key, label: mapped.label };
}
