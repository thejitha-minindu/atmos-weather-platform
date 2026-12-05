import { Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import Redis, { type RedisOptions } from 'ioredis';
import { APP_CONFIG, type AppConfig } from '../config/env.config';

export interface CacheEnvelope<T> {
  cachedAt: string;
  freshUntil: number;
  payload: T;
}

export type CacheResolutionStatus = 'HIT' | 'MISS' | 'STALE' | 'BYPASS';

export interface CacheFetchResult<T> {
  value: T;
  status: CacheResolutionStatus;
  cachedAt: string;
  providerDurationMs?: number;
}

@Injectable()
export class CacheService implements OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);
  private readonly client: Redis;
  private readonly inFlight = new Map<string, Promise<CacheFetchResult<unknown>>>();

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    const isTls = config.REDIS_URL.startsWith('rediss://');
    const options: RedisOptions = {
      lazyConnect: true,
      enableReadyCheck: false,
      maxRetriesPerRequest: 2,
      connectTimeout: 4000,
      ...(isTls ? { tls: {} } : {}),
      retryStrategy: (times) => {
        if (times > 5) return null;
        return Math.min(times * 150, 1500);
      },
    };

    this.client = new Redis(config.REDIS_URL, options);
    this.client.on('error', (err) => {
      this.logger.warn({ err: err.message }, 'Redis client error');
    });
  }

  async ping(): Promise<boolean> {
    try {
      const pong = await this.client.ping();
      return pong === 'PONG';
    } catch (error) {
      this.logger.warn(
        { err: error instanceof Error ? error.message : String(error) },
        'Redis readiness ping failed',
      );
      return false;
    }
  }

  async getEnvelope<T>(key: string): Promise<{ envelope: CacheEnvelope<T> | null; failed: boolean }> {
    try {
      const raw = await this.client.get(key);
      if (!raw) return { envelope: null, failed: false };
      const parsed = JSON.parse(raw) as CacheEnvelope<T>;
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        typeof parsed.freshUntil !== 'number' ||
        !('payload' in parsed)
      ) {
        return { envelope: null, failed: false };
      }
      return { envelope: parsed, failed: false };
    } catch (error) {
      this.logger.warn(
        { key, err: error instanceof Error ? error.message : String(error) },
        'Redis GET failed; failing open',
      );
      return { envelope: null, failed: true };
    }
  }

  async setEnvelope<T>(
    key: string,
    payload: T,
    freshTtlSeconds: number,
    staleTtlSeconds: number,
  ): Promise<string> {
    const now = Date.now();
    const cachedAt = new Date(now).toISOString();
    const physicalTtl = Math.max(freshTtlSeconds, staleTtlSeconds);
    const envelope: CacheEnvelope<T> = {
      cachedAt,
      freshUntil: now + freshTtlSeconds * 1000,
      payload,
    };

    try {
      await this.client.set(key, JSON.stringify(envelope), 'EX', physicalTtl);
    } catch (error) {
      this.logger.warn(
        { key, err: error instanceof Error ? error.message : String(error) },
        'Redis SET failed; continuing without cache write',
      );
    }

    return cachedAt;
  }

  /**
   * Two-tier cache read with single-flight in-process coalescing, stale-on-error fallback,
   * and fail-open behavior when Redis itself is unavailable.
   */
  async getOrFetch<T>(options: {
    key: string;
    freshTtlSeconds: number;
    staleTtlSeconds: number;
    fetcher: () => Promise<T>;
  }): Promise<CacheFetchResult<T>> {
    const { key, freshTtlSeconds, staleTtlSeconds, fetcher } = options;

    const alreadyInFlight = this.inFlight.get(key) as Promise<CacheFetchResult<T>> | undefined;
    if (alreadyInFlight) {
      return alreadyInFlight;
    }

    const { envelope, failed: redisFailed } = await this.getEnvelope<T>(key);

    if (envelope && Date.now() < envelope.freshUntil) {
      return {
        value: envelope.payload,
        status: 'HIT',
        cachedAt: envelope.cachedAt,
      };
    }

    const existingPromise = this.inFlight.get(key) as Promise<CacheFetchResult<T>> | undefined;
    if (existingPromise) {
      return existingPromise;
    }

    const loadPromise = (async (): Promise<CacheFetchResult<T>> => {
      const startedAt = performance.now();
      try {
        const freshValue = await fetcher();
        const providerDurationMs = Math.round(performance.now() - startedAt);
        const cachedAt = redisFailed
          ? new Date().toISOString()
          : await this.setEnvelope(key, freshValue, freshTtlSeconds, staleTtlSeconds);

        return {
          value: freshValue,
          status: redisFailed ? 'BYPASS' : 'MISS',
          cachedAt,
          providerDurationMs,
        };
      } catch (error) {
        if (envelope) {
          this.logger.warn(
            {
              key,
              cachedAt: envelope.cachedAt,
              err: error instanceof Error ? error.message : String(error),
            },
            'Upstream provider failed; serving stale cached payload',
          );
          return {
            value: envelope.payload,
            status: 'STALE',
            cachedAt: envelope.cachedAt,
            providerDurationMs: Math.round(performance.now() - startedAt),
          };
        }
        throw error;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, loadPromise as Promise<CacheFetchResult<unknown>>);
    return loadPromise;
  }

  async evalScript(
    script: string,
    keys: string[],
    args: Array<string | number>,
  ): Promise<unknown> {
    return this.client.eval(script, keys.length, ...keys, ...args);
  }

  async deleteByPrefix(prefix: string): Promise<void> {
    try {
      let cursor = '0';
      do {
        const [nextCursor, keys] = await this.client.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 100);
        cursor = nextCursor;
        if (keys.length > 0) {
          await this.client.del(...keys);
        }
      } while (cursor !== '0');
    } catch (error) {
      this.logger.warn(
        { prefix, err: error instanceof Error ? error.message : String(error) },
        'Redis deleteByPrefix failed',
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client.status === 'wait' || this.client.status === 'end') {
      this.client.disconnect();
      return;
    }
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
    }
  }
}
