import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { CacheService } from '../../cache/cache.service';
import { loadAppConfig } from '../../config/env.config';
import { MetricsService } from '../../observability/metrics.service';
import { AtmosException } from '../errors/atmos.exception';
import { RateLimitGuard } from './rate-limit.guard';

describe('RateLimitGuard', () => {
  function buildGuard(evalImpl: jest.Mock, tier: string = 'default') {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(tier),
    } as unknown as Reflector;
    const cache = {
      evalScript: evalImpl,
    } as unknown as CacheService;
    const metrics = new MetricsService();
    const config = loadAppConfig({
      NODE_ENV: 'test',
      RATE_LIMIT_ENABLED: 'true',
      RATE_LIMIT_ANON_PER_MIN: '30',
      RATE_LIMIT_AUTH_PER_MIN: '100',
      RATE_LIMIT_AUTH_ENDPOINT_PER_MIN: '5',
    });
    return { guard: new RateLimitGuard(reflector, cache, metrics, config), metrics };
  }

  function makeContext(user?: { id: string; email: string }) {
    const headers: Record<string, string> = {};
    const ctx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          ip: '203.0.113.10',
          socket: { remoteAddress: '203.0.113.10' },
          user,
        }),
        getResponse: () => ({
          setHeader: (k: string, v: string) => {
            headers[k] = v;
          },
        }),
      }),
    } as unknown as ExecutionContext;
    return { ctx, headers };
  }

  it('applies 30/min limit for anonymous IP and sets RateLimit headers', async () => {
    const evalMock = jest.fn().mockResolvedValue([1, 59_000]);
    const { guard } = buildGuard(evalMock);
    const { ctx, headers } = makeContext();

    const allowed = await guard.canActivate(ctx);
    expect(allowed).toBe(true);
    expect(evalMock).toHaveBeenCalledWith(expect.any(String), ['rl:v1:ip:203.0.113.10'], [60_000]);
    expect(headers['RateLimit-Limit']).toBe('30');
    expect(headers['RateLimit-Remaining']).toBe('29');
  });

  it('applies 100/min per-user limit when OptionalJwtAuthGuard populates req.user', async () => {
    const evalMock = jest.fn().mockResolvedValue([2, 58_000]);
    const { guard } = buildGuard(evalMock);
    const { ctx, headers } = makeContext({ id: 'user-123', email: 'a@b.com' });

    await guard.canActivate(ctx);
    expect(evalMock).toHaveBeenCalledWith(expect.any(String), ['rl:v1:user:user-123'], [60_000]);
    expect(headers['RateLimit-Limit']).toBe('100');
    expect(headers['RateLimit-Remaining']).toBe('98');
  });

  it('throws 429 RATE_LIMIT_EXCEEDED with Retry-After when auth tier exceeds 5/min', async () => {
    const evalMock = jest.fn().mockResolvedValue([6, 42_000]);
    const { guard, metrics } = buildGuard(evalMock, 'auth');
    const { ctx } = makeContext();

    await expect(guard.canActivate(ctx)).rejects.toThrow(AtmosException);
    try {
      await guard.canActivate(ctx);
    } catch (err) {
      const ex = err as AtmosException;
      expect(ex.getStatus()).toBe(429);
      expect(ex.code).toBe('RATE_LIMIT_EXCEEDED');
      expect(ex.headers?.['Retry-After']).toBe('42');
    }
    expect(metrics.getSnapshot().rateLimit.exceededTotal).toBe(2);
  });

  it('fails open when Redis script throws', async () => {
    const evalMock = jest.fn().mockRejectedValue(new Error('Redis down'));
    const { guard } = buildGuard(evalMock);
    const { ctx } = makeContext();

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });
});
