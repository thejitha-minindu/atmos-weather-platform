import { loadAppConfig } from '../config/env.config';
import { CacheService } from './cache.service';

describe('CacheService', () => {
  let service: CacheService;
  let mockStore: Map<string, string>;

  beforeEach(() => {
    mockStore = new Map();
    const config = loadAppConfig({ NODE_ENV: 'test' });
    service = new CacheService(config);

    // Replace internal Redis methods with an in-memory mock for deterministic unit tests
    const internalClient = (
      service as unknown as {
        client: {
          get: jest.Mock;
          set: jest.Mock;
          quit: jest.Mock;
          disconnect: jest.Mock;
        };
      }
    ).client;
    internalClient.get = jest.fn(async (key: string) => mockStore.get(key) ?? null);
    internalClient.set = jest.fn(async (key: string, value: string) => {
      mockStore.set(key, value);
      return 'OK';
    });
    internalClient.quit = jest.fn(async () => 'OK');
    internalClient.disconnect = jest.fn();
  });

  afterEach(async () => {
    await service.onModuleDestroy();
  });

  it('caches fresh values and returns HIT on subsequent reads', async () => {
    const fetcher = jest.fn(async () => ({ temp: 29.1 }));

    const first = await service.getOrFetch({
      key: 'weather:v1:6.9271:79.8612:auto',
      freshTtlSeconds: 600,
      staleTtlSeconds: 3600,
      fetcher,
    });
    expect(first.status).toBe('MISS');
    expect(first.value).toEqual({ temp: 29.1 });
    expect(fetcher).toHaveBeenCalledTimes(1);

    const second = await service.getOrFetch({
      key: 'weather:v1:6.9271:79.8612:auto',
      freshTtlSeconds: 600,
      staleTtlSeconds: 3600,
      fetcher,
    });
    expect(second.status).toBe('HIT');
    expect(second.value).toEqual({ temp: 29.1 });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('coalesces concurrent misses using single-flight deduplication', async () => {
    let resolveFetch!: (val: { temp: number }) => void;
    const fetcher = jest.fn(
      () =>
        new Promise<{ temp: number }>((resolve) => {
          resolveFetch = resolve;
        }),
    );

    const p1 = service.getOrFetch({
      key: 'weather:v1:51.5074:-0.1278:auto',
      freshTtlSeconds: 600,
      staleTtlSeconds: 3600,
      fetcher,
    });
    const p2 = service.getOrFetch({
      key: 'weather:v1:51.5074:-0.1278:auto',
      freshTtlSeconds: 600,
      staleTtlSeconds: 3600,
      fetcher,
    });

    // Allow the async Redis GET microtask to resolve and invoke fetcher
    await new Promise((resolve) => setImmediate(resolve));
    resolveFetch({ temp: 18.5 });
    const [r1, r2] = await Promise.all([p1, p2]);

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(r1.value).toEqual({ temp: 18.5 });
    expect(r2.value).toEqual({ temp: 18.5 });
  });

  it('serves STALE payload when logical TTL expired and upstream fails', async () => {
    mockStore.set(
      'weather:v1:6.9271:79.8612:auto',
      JSON.stringify({
        cachedAt: '2026-08-30T08:00:00.000Z',
        freshUntil: Date.now() - 5000,
        payload: { temp: 27.4 },
      }),
    );

    const fetcher = jest.fn(async () => {
      throw new Error('Open-Meteo timeout');
    });

    const result = await service.getOrFetch({
      key: 'weather:v1:6.9271:79.8612:auto',
      freshTtlSeconds: 600,
      staleTtlSeconds: 3600,
      fetcher,
    });

    expect(result.status).toBe('STALE');
    expect(result.value).toEqual({ temp: 27.4 });
  });

  it('fails open with BYPASS status when Redis GET throws', async () => {
    const internalClient = (
      service as unknown as { client: { get: jest.Mock } }
    ).client;
    internalClient.get.mockRejectedValueOnce(new Error('ECONNREFUSED'));

    const fetcher = jest.fn(async () => ({ temp: 22.0 }));

    const result = await service.getOrFetch({
      key: 'weather:v1:35.6762:139.6503:auto',
      freshTtlSeconds: 600,
      staleTtlSeconds: 3600,
      fetcher,
    });

    expect(result.status).toBe('BYPASS');
    expect(result.value).toEqual({ temp: 22.0 });
  });
});
