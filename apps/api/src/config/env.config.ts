import { z } from 'zod';

const booleanString = z
  .union([z.boolean(), z.string()])
  .transform((val) => {
    if (typeof val === 'boolean') return val;
    return val.toLowerCase() === 'true' || val === '1';
  });

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),

  ALLOWED_ORIGINS: z
    .string()
    .default('http://localhost:3000')
    .transform((s) =>
      s
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean),
    ),
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  COOKIE_SECURE: booleanString.default(false),
  COOKIE_NAME: z.string().min(1).default('atmos_rt'),

  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters')
    .default('dev-only-jwt-access-secret-key-min-32-chars!!'),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14),
  REFRESH_GRACE_WINDOW_SECONDS: z.coerce.number().int().min(0).max(60).default(10),
  IP_HASH_SALT: z.string().min(8).default('dev-only-ip-hash-salt'),

  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://atmos:atmos_dev_password@localhost:5432/atmos?schema=public'),
  DIRECT_URL: z
    .string()
    .min(1)
    .default('postgresql://atmos:atmos_dev_password@localhost:5432/atmos?schema=public'),

  REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
  WEATHER_CACHE_FRESH_TTL_SECONDS: z.coerce.number().int().min(10).default(600),
  WEATHER_CACHE_STALE_TTL_SECONDS: z.coerce.number().int().min(60).default(3600),
  GEOCODE_CACHE_FRESH_TTL_SECONDS: z.coerce.number().int().min(60).default(86400),
  GEOCODE_CACHE_STALE_TTL_SECONDS: z.coerce.number().int().min(120).default(172800),

  RATE_LIMIT_ENABLED: booleanString.default(true),
  RATE_LIMIT_ANON_PER_MIN: z.coerce.number().int().min(1).default(30),
  RATE_LIMIT_AUTH_PER_MIN: z.coerce.number().int().min(1).default(100),
  RATE_LIMIT_AUTH_ENDPOINT_PER_MIN: z.coerce.number().int().min(1).default(5),

  OPEN_METEO_FORECAST_BASE_URL: z
    .string()
    .url()
    .default('https://api.open-meteo.com/v1'),
  OPEN_METEO_GEOCODING_BASE_URL: z
    .string()
    .url()
    .default('https://geocoding-api.open-meteo.com/v1'),
  OPEN_METEO_TIMEOUT_MS: z.coerce.number().int().min(500).max(15000).default(4000),
});

export type AppConfig = z.infer<typeof envSchema>;

export const APP_CONFIG = Symbol('APP_CONFIG');

export function loadAppConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}
