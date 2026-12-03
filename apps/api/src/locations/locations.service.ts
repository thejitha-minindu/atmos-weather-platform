import { Inject, Injectable } from '@nestjs/common';
import type { Location } from '@atmos/shared';
import { type CacheResolutionStatus, CacheService } from '../cache/cache.service';
import { APP_CONFIG, type AppConfig } from '../config/env.config';
import { MetricsService } from '../observability/metrics.service';
import type { SearchLocationsQueryDto } from './dto/search-locations.query.dto';
import {
  GEOCODING_PROVIDER,
  type GeocodingProvider,
} from './interfaces/geocoding-provider.interface';

const CANONICAL_GEOCODE_FETCH_LIMIT = 10;

export interface LocationSearchResult {
  locations: Location[];
  cacheStatus: CacheResolutionStatus;
  providerDurationMs?: number;
}

@Injectable()
export class LocationsService {
  constructor(
    @Inject(GEOCODING_PROVIDER) private readonly geocodingProvider: GeocodingProvider,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly cache: CacheService,
    private readonly metrics: MetricsService,
  ) {}

  async search(query: SearchLocationsQueryDto): Promise<LocationSearchResult> {
    const normalizedQuery = query.q.trim().replace(/\s+/g, ' ').toLowerCase();
    const language = query.language ?? 'en';
    const countryKey = query.countryCode ?? 'ALL';
    const limit = query.limit ?? 5;

    const cacheKey = `geocode:v1:${language}:${countryKey}:${normalizedQuery}`;

    const result = await this.cache.getOrFetch<Location[]>({
      key: cacheKey,
      freshTtlSeconds: this.config.GEOCODE_CACHE_FRESH_TTL_SECONDS,
      staleTtlSeconds: this.config.GEOCODE_CACHE_STALE_TTL_SECONDS,
      fetcher: () =>
        this.geocodingProvider.searchLocations({
          query: query.q.trim(),
          limit: CANONICAL_GEOCODE_FETCH_LIMIT,
          language,
          countryCode: query.countryCode,
        }),
    });

    this.metrics.recordCacheResult(result.status);

    return {
      locations: result.value.slice(0, limit),
      cacheStatus: result.status,
      providerDurationMs: result.providerDurationMs,
    };
  }
}
