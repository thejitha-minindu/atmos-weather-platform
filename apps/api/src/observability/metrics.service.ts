import { Injectable } from '@nestjs/common';
import type { CacheResolutionStatus } from '../cache/cache.service';

export interface MetricsSnapshot {
  uptimeSeconds: number;
  http: {
    totalRequests: number;
    byStatusClass: Record<string, number>;
    avgDurationMs: number;
  };
  cache: {
    hits: number;
    misses: number;
    stale: number;
    bypass: number;
    hitRatePercent: number;
  };
  provider: {
    totalCalls: number;
    errors: number;
    avgDurationMs: number;
  };
  rateLimit: {
    exceededTotal: number;
  };
}

@Injectable()
export class MetricsService {
  private readonly startedAt = Date.now();
  private totalHttpRequests = 0;
  private totalHttpDurationMs = 0;
  private readonly statusClassCounts: Record<string, number> = {};

  private cacheHits = 0;
  private cacheMisses = 0;
  private cacheStale = 0;
  private cacheBypass = 0;

  private providerCalls = 0;
  private providerErrors = 0;
  private totalProviderDurationMs = 0;

  private rateLimitExceeded = 0;

  recordHttpRequest(statusCode: number, durationMs: number): void {
    this.totalHttpRequests += 1;
    this.totalHttpDurationMs += durationMs;
    const statusClass = `${Math.floor(statusCode / 100)}xx`;
    this.statusClassCounts[statusClass] = (this.statusClassCounts[statusClass] ?? 0) + 1;
  }

  recordCacheResult(status: CacheResolutionStatus): void {
    if (status === 'HIT') this.cacheHits += 1;
    else if (status === 'MISS') this.cacheMisses += 1;
    else if (status === 'STALE') this.cacheStale += 1;
    else this.cacheBypass += 1;
  }

  recordProviderCall(durationMs: number, failed: boolean): void {
    this.providerCalls += 1;
    this.totalProviderDurationMs += durationMs;
    if (failed) this.providerErrors += 1;
  }

  recordRateLimitExceeded(): void {
    this.rateLimitExceeded += 1;
  }

  getSnapshot(): MetricsSnapshot {
    const cacheEvaluated = this.cacheHits + this.cacheMisses + this.cacheStale;
    const hitRatePercent =
      cacheEvaluated === 0
        ? 0
        : Math.round(((this.cacheHits + this.cacheStale) / cacheEvaluated) * 1000) / 10;

    return {
      uptimeSeconds: Math.round((Date.now() - this.startedAt) / 1000),
      http: {
        totalRequests: this.totalHttpRequests,
        byStatusClass: { ...this.statusClassCounts },
        avgDurationMs:
          this.totalHttpRequests === 0
            ? 0
            : Math.round((this.totalHttpDurationMs / this.totalHttpRequests) * 10) / 10,
      },
      cache: {
        hits: this.cacheHits,
        misses: this.cacheMisses,
        stale: this.cacheStale,
        bypass: this.cacheBypass,
        hitRatePercent,
      },
      provider: {
        totalCalls: this.providerCalls,
        errors: this.providerErrors,
        avgDurationMs:
          this.providerCalls === 0
            ? 0
            : Math.round((this.totalProviderDurationMs / this.providerCalls) * 10) / 10,
      },
      rateLimit: {
        exceededTotal: this.rateLimitExceeded,
      },
    };
  }
}
