import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { CacheService } from '../src/cache/cache.service';
import { APP_CONFIG, type AppConfig } from '../src/config/env.config';
import { PrismaService } from '../src/database/prisma.service';

describe('Health & Problem Details (integration)', () => {
  let app: INestApplication;
  let prismaPing: jest.SpyInstance;
  let cachePing: jest.SpyInstance;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    const config = app.get<AppConfig>(APP_CONFIG);
    configureApp(app, config);
    await app.init();

    prismaPing = jest.spyOn(app.get(PrismaService), 'ping');
    cachePing = jest.spyOn(app.get(CacheService), 'ping');
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health returns 200 ok with x-request-id without touching dependencies', async () => {
    prismaPing.mockClear();
    cachePing.mockClear();

    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);

    expect(res.headers['x-request-id']).toMatch(/^req_/);
    expect(res.body).toEqual({
      data: {
        status: 'ok',
        timestamp: expect.any(String),
      },
    });
    expect(prismaPing).not.toHaveBeenCalled();
    expect(cachePing).not.toHaveBeenCalled();
  });

  it('GET /api/v1/health/ready returns 200 when postgres and redis are up', async () => {
    prismaPing.mockResolvedValueOnce(true);
    cachePing.mockResolvedValueOnce(true);

    const res = await request(app.getHttpServer()).get('/api/v1/health/ready').expect(200);

    expect(res.body.data).toMatchObject({
      status: 'ready',
      checks: { postgres: 'up', redis: 'up' },
    });
  });

  it('GET /api/v1/health/ready returns 503 when redis is down', async () => {
    prismaPing.mockResolvedValueOnce(true);
    cachePing.mockResolvedValueOnce(false);

    const res = await request(app.getHttpServer()).get('/api/v1/health/ready').expect(503);

    expect(res.body.data).toMatchObject({
      status: 'degraded',
      checks: { postgres: 'up', redis: 'down' },
    });
  });

  it('returns RFC 7807 application/problem+json on unknown routes', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/does-not-exist')
      .expect(404)
      .expect('Content-Type', /application\/problem\+json/);

    expect(res.body).toMatchObject({
      status: 404,
      code: 'RESOURCE_NOT_FOUND',
      instance: '/api/v1/does-not-exist',
      requestId: expect.stringMatching(/^req_/),
    });
  });
});
