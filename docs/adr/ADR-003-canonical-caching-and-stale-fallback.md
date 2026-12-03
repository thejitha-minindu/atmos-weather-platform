# ADR-003: Canonical Weather Caching and Two-Tier Stale Fallback

## Status

Accepted

## Context

`GET /api/v1/weather` returns a single aggregate response (current conditions, hourly forecast, and daily forecast) parameterized by `latitude`, `longitude`, `units` (`metric` | `imperial`), `forecastDays` (`1–16`), and `timezone`.

Caching each combination of `(lat, lon, units, forecastDays, timezone)` separately fragments Redis hit rates and wastes upstream Open-Meteo calls when a user toggles between `°C`/`°F` or `7-day`/`16-day` views. Additionally, setting a single 10-minute physical Redis expiration eliminates any cached payload needed for stale-on-error fallback if Open-Meteo fails shortly after expiry.

## Decision

1. **Canonical 16-Day Metric Cache:** `OpenMeteoWeatherProvider` always fetches the canonical 16-day metric forecast and normalizes it into the Atmos domain model. `WeatherService` caches that canonical object under:
   `weather:v1:{lat4}:{lon4}:{timezone}`
   and performs deterministic `forecastDays` slicing (`1..16`) and `metric -> imperial` unit conversion in memory on every read.
2. **Canonical Geocoding Cache:** `LocationsService` caches up to 10 normalized geocoding matches under:
   `geocode:v1:{language}:{countryCodeOrALL}:{normalizedQuery}`
   and slices `limit` (`1–10`) in memory.
3. **Two-Tier TTL Envelope:** Values are stored as `{ cachedAt, freshUntil, payload }` with logical freshness (`10m` weather / `24h` geocoding) shorter than physical Redis expiry (`60m` weather / `48h` geocoding).
4. **Single-Flight Coalescing & Fail-Open:** Concurrent cache misses for the same key share one in-flight upstream promise (`Map<string, Promise>`). If Open-Meteo fails (`502`/`504`) while a stale entry exists within the physical TTL, Atmos returns the stale payload and logs a warning. If Redis itself is unreachable, `CacheService` logs the error and fails open to the upstream provider.

## Alternatives Considered

- **Cache per `(units, forecastDays)` permutation:** Simpler service code, but lowers hit ratio by 4x+ and duplicates Open-Meteo calls whenever users toggle units or 7/16 days. Rejected.
- **Separate Redis keys for current/hourly/daily:** Requires 3 Redis round-trips per weather request (tripling Upstash command usage) and complicates aggregate consistency. Rejected.

## Consequences

- **Positive:** Maximum cache sharing across guest and registered users; single Redis `GET` per weather hit (ideal for Upstash Free's command budget); resilient degraded mode during Open-Meteo outages; versioned key prefix (`v1`) prevents schema deserialization errors on deploy.
- **Negative:** Slight extra payload size per cached weather entry (16 days stored even if only 7 days were first requested), negligible at ~15–25 KB JSON.
