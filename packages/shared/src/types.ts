export type UnitsSystem = 'metric' | 'imperial';

export type ThemePreference = 'light' | 'dark' | 'system';

export interface WeatherUnits {
  temperature: '°C' | '°F';
  windSpeed: 'km/h' | 'mph';
  precipitation: 'mm' | 'in';
}

export interface Location {
  externalId: string;
  name: string;
  admin1: string | null;
  country: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

export type WeatherConditionKey =
  | 'clear'
  | 'mainly-clear'
  | 'partly-cloudy'
  | 'overcast'
  | 'fog'
  | 'drizzle'
  | 'freezing-drizzle'
  | 'rain'
  | 'freezing-rain'
  | 'snow'
  | 'rain-showers'
  | 'snow-showers'
  | 'thunderstorm'
  | 'thunderstorm-hail'
  | 'unknown';

export interface WeatherCondition {
  code: number;
  key: WeatherConditionKey;
  label: string;
}

export interface WeatherLocationMetadata {
  latitude: number;
  longitude: number;
  timezone: string;
  utcOffsetSeconds: number;
}

export interface CurrentWeather {
  observedAt: string;
  temperature: number;
  feelsLike: number;
  humidity: number;
  precipitation: number;
  rain: number;
  windSpeed: number;
  windDirection: number;
  windGust: number;
  uvIndex: number | null;
  condition: WeatherCondition;
  isDay: boolean;
}

export interface HourlyWeather {
  time: string;
  temperature: number;
  feelsLike: number;
  humidity: number;
  precipitation: number;
  precipitationProbability: number | null;
  windSpeed: number;
  windDirection: number;
  windGust: number;
  uvIndex: number | null;
  condition: WeatherCondition;
  isDay: boolean;
}

export interface DailyWeather {
  date: string;
  temperatureMax: number;
  temperatureMin: number;
  apparentTemperatureMax: number;
  apparentTemperatureMin: number;
  precipitationSum: number;
  precipitationProbabilityMax: number | null;
  windSpeedMax: number;
  windGustMax: number;
  uvIndexMax: number | null;
  sunrise: string;
  sunset: string;
  condition: WeatherCondition;
}

export interface WeatherData {
  location: WeatherLocationMetadata;
  units: WeatherUnits;
  current: CurrentWeather;
  hourly: HourlyWeather[];
  daily: DailyWeather[];
  generatedAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface AuthSessionData {
  user: UserProfile;
  accessToken: string;
  expiresIn: number;
}

export interface RefreshTokenData {
  accessToken: string;
  expiresIn: number;
}

export interface LogoutData {
  loggedOut: boolean;
}

export interface Favorite {
  id: string;
  location: Location;
  createdAt: string;
}

export interface HistoryEntry {
  id: string;
  location: Location;
  searchedAt: string;
}

export interface PaginationMeta {
  nextCursor: string | null;
  hasMore: boolean;
}

export interface Preferences {
  units: UnitsSystem;
  theme: ThemePreference;
  updatedAt: string;
}

export interface HealthLivenessData {
  status: 'ok';
  timestamp: string;
}

export interface HealthReadinessData {
  status: 'ready' | 'degraded';
  checks: {
    postgres: 'up' | 'down';
    redis: 'up' | 'down';
  };
  timestamp: string;
}

export interface ApiSuccessResponse<T> {
  data: T;
}

export interface ApiPaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
}

export interface ProblemDetailFieldError {
  field: string;
  message: string;
  code: string;
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  code: string;
  errors?: ProblemDetailFieldError[];
  requestId: string;
  timestamp: string;
}
