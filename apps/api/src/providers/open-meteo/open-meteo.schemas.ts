import { z } from 'zod';

export const openMeteoGeocodeItemSchema = z.object({
  id: z.number().int(),
  name: z.string().min(1),
  latitude: z.number().finite(),
  longitude: z.number().finite(),
  country_code: z.string().min(2).max(2),
  country: z.string().min(1).optional(),
  admin1: z.string().optional(),
  timezone: z.string().min(1).optional(),
});

export const openMeteoGeocodeResponseSchema = z.object({
  results: z.array(openMeteoGeocodeItemSchema).optional(),
});

export const openMeteoForecastResponseSchema = z.object({
  latitude: z.number().finite(),
  longitude: z.number().finite(),
  utc_offset_seconds: z.number().int(),
  timezone: z.string().min(1),
  current: z.object({
    time: z.string().min(1),
    temperature_2m: z.number().finite(),
    relative_humidity_2m: z.number().finite(),
    apparent_temperature: z.number().finite(),
    is_day: z.number().int(),
    precipitation: z.number().finite(),
    rain: z.number().finite(),
    weather_code: z.number().int(),
    wind_speed_10m: z.number().finite(),
    wind_direction_10m: z.number().finite(),
    wind_gusts_10m: z.number().finite(),
    uv_index: z.number().finite().nullable().optional(),
  }),
  hourly: z.object({
    time: z.array(z.string().min(1)),
    temperature_2m: z.array(z.number().finite()),
    relative_humidity_2m: z.array(z.number().finite()),
    apparent_temperature: z.array(z.number().finite()),
    precipitation_probability: z.array(z.number().finite().nullable()).optional(),
    precipitation: z.array(z.number().finite()),
    weather_code: z.array(z.number().int()),
    wind_speed_10m: z.array(z.number().finite()),
    wind_direction_10m: z.array(z.number().finite()),
    wind_gusts_10m: z.array(z.number().finite()),
    uv_index: z.array(z.number().finite().nullable()).optional(),
    is_day: z.array(z.number().int()),
  }),
  daily: z.object({
    time: z.array(z.string().min(1)),
    weather_code: z.array(z.number().int()),
    temperature_2m_max: z.array(z.number().finite()),
    temperature_2m_min: z.array(z.number().finite()),
    apparent_temperature_max: z.array(z.number().finite()),
    apparent_temperature_min: z.array(z.number().finite()),
    sunrise: z.array(z.string().min(1)),
    sunset: z.array(z.string().min(1)),
    uv_index_max: z.array(z.number().finite().nullable()).optional(),
    precipitation_sum: z.array(z.number().finite()),
    precipitation_probability_max: z.array(z.number().finite().nullable()).optional(),
    wind_speed_10m_max: z.array(z.number().finite()),
    wind_gusts_10m_max: z.array(z.number().finite()),
  }),
});

export type OpenMeteoForecastResponse = z.infer<typeof openMeteoForecastResponseSchema>;
export type OpenMeteoGeocodeResponse = z.infer<typeof openMeteoGeocodeResponseSchema>;
