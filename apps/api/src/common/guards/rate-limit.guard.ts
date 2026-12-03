import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { ATMOS_ERROR_CODES } from '@atmos/shared';
import { CacheService } from '../../cache/cache.service';
import { APP_CONFIG, type AppConfig } from '../../config/env.config';
import { MetricsService } from '../../observability/metrics.service';
import {
  RATE_LIMIT_TIER_KEY,
  type RateLimitTierType,
} from '../decorators/rate-limit-tier.decorator';
import { AtmosException } from '../errors/atmos.exception';
import type { AtmosRequest } from '../types/request.types';

const WINDOW_MS = 60_000;

// Single-command atomic counter + TTL for Upstash command-budget efficiency
const RATE_LIMIT_LUA = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
local pttl = redis.call('PTTL', KEYS[1])
return { current, pttl }
`;

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly logger = new Logger(RateLimitGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly cache: CacheService,
    private readonly metrics: MetricsService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!this.config.RATE_LIMIT_ENABLED) {
      return true;
    }

    const tier =
      this.reflector.getAllAndOverride<RateLimitTierType>(RATE_LIMIT_TIER_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? 'default';

    if (tier === 'skip') {
      return true;
    }

    const http = context.switchToHttp();
    const req = http.getRequest<AtmosRequest>();
    const res = http.getResponse<Response>();

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const isAuthTier = tier === 'auth';
    const limit = isAuthTier
      ? this.config.RATE_LIMIT_AUTH_ENDPOINT_PER_MIN
      : req.user
        ? this.config.RATE_LIMIT_AUTH_PER_MIN
        : this.config.RATE_LIMIT_ANON_PER_MIN;

    const bucketKey = isAuthTier
      ? `rl:v1:auth:${clientIp}`
      : req.user
        ? `rl:v1:user:${req.user.id}`
        : `rl:v1:ip:${clientIp}`;

    try {
      const raw = (await this.cache.evalScript(RATE_LIMIT_LUA, [bucketKey], [WINDOW_MS])) as [
        number,
        number,
      ];
      const count = Number(raw[0] ?? 1);
      const pttlMs = Math.max(1000, Number(raw[1] ?? WINDOW_MS));
      const remaining = Math.max(0, limit - count);
      const resetEpochSeconds = Math.ceil((Date.now() + pttlMs) / 1000);
      const retryAfterSeconds = Math.max(1, Math.ceil(pttlMs / 1000));

      res.setHeader('RateLimit-Limit', String(limit));
      res.setHeader('RateLimit-Remaining', String(remaining));
      res.setHeader('RateLimit-Reset', String(resetEpochSeconds));

      if (count > limit) {
        this.metrics.recordRateLimitExceeded();
        throw new AtmosException({
          status: HttpStatus.TOO_MANY_REQUESTS,
          code: ATMOS_ERROR_CODES.RATE_LIMIT_EXCEEDED,
          title: 'Too many requests',
          detail: 'Rate limit exceeded. Please wait before retrying.',
          headers: {
            'Retry-After': String(retryAfterSeconds),
          },
        });
      }

      return true;
    } catch (error) {
      if (error instanceof AtmosException) {
        throw error;
      }
      this.logger.warn(
        { err: error instanceof Error ? error.message : String(error), bucketKey },
        'Redis rate limiter unavailable; failing open',
      );
      return true;
    }
  }
}
