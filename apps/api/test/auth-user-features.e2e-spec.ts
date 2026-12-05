import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { APP_CONFIG, type AppConfig } from '../src/config/env.config';
import { PrismaService } from '../src/database/prisma.service';

const COLOMBO_LOCATION = {
  externalId: 'open-meteo:1248991',
  name: 'Colombo',
  admin1: 'Western Province',
  country: 'Sri Lanka',
  countryCode: 'LK',
  latitude: 6.9271,
  longitude: 79.8612,
  timezone: 'Asia/Colombo',
};

const TOKYO_LOCATION = {
  externalId: 'open-meteo:1850147',
  name: 'Tokyo',
  admin1: 'Tokyo',
  country: 'Japan',
  countryCode: 'JP',
  latitude: 35.6762,
  longitude: 139.6503,
  timezone: 'Asia/Tokyo',
};

describe('Auth, Favorites, History & Preferences (PostgreSQL integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let dbAvailable = false;
  let previousRateLimitEnabled: string | undefined;

  beforeAll(async () => {
    previousRateLimitEnabled = process.env.RATE_LIMIT_ENABLED;
    process.env.RATE_LIMIT_ENABLED = 'false';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    const config = app.get<AppConfig>(APP_CONFIG);
    configureApp(app, config);
    await app.init();

    prisma = app.get(PrismaService);
    dbAvailable = await prisma.ping();
    if (dbAvailable) {
      await prisma.user.deleteMany({
        where: { email: { endsWith: '@integration-test.atmos.example' } },
      });
    }
  });

  afterAll(async () => {
    if (dbAvailable) {
      await prisma.user.deleteMany({
        where: { email: { endsWith: '@integration-test.atmos.example' } },
      });
    }
    await app.close();
    if (previousRateLimitEnabled === undefined) {
      delete process.env.RATE_LIMIT_ENABLED;
    } else {
      process.env.RATE_LIMIT_ENABLED = previousRateLimitEnabled;
    }
  });

  it('completes register -> refresh rotation -> favorites -> cursor history -> preferences -> logout', async () => {
    if (!dbAvailable) {
      console.warn('Skipping PostgreSQL integration assertions because DATABASE_URL is unreachable.');
      return;
    }

    const emailA = `user-a-${Date.now()}@integration-test.atmos.example`;
    const emailB = `user-b-${Date.now()}@integration-test.atmos.example`;
    const password = 'correct horse battery staple';

    // 1. Register User A
    const regA = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ name: 'User A', email: emailA, password })
      .expect(201);

    const tokenA = regA.body.data.accessToken as string;
    const cookiesA = regA.headers['set-cookie'] as unknown as string[];
    expect(tokenA).toBeTruthy();
    expect(cookiesA[0]).toContain('HttpOnly');
    expect(cookiesA[0]).toContain('Path=/api/v1/auth');

    // Duplicate email -> 409
    const dupRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ name: 'User A Dup', email: emailA.toUpperCase(), password })
      .expect(409);
    expect(dupRes.body.code).toBe('EMAIL_ALREADY_EXISTS');

    // 2. GET /users/me
    const meRes = await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(meRes.body.data.email).toBe(emailA);

    // 3. Refresh token rotation
    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookiesA)
      .expect(200);
    const rotatedCookies = refreshRes.headers['set-cookie'] as unknown as string[];
    expect(refreshRes.body.data.accessToken).toBeTruthy();
    expect(rotatedCookies[0]).not.toEqual(cookiesA[0]);

    // 4. Favorites CRUD + deduplication + cross-user isolation
    const fav1 = await request(app.getHttpServer())
      .post('/api/v1/favorites')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ location: COLOMBO_LOCATION })
      .expect(201);
    const favId = fav1.body.data.id as string;

    await request(app.getHttpServer())
      .post('/api/v1/favorites')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        location: { ...COLOMBO_LOCATION, latitude: 6.92711, longitude: 79.86122 },
      })
      .expect(409);

    // Register User B and verify User B cannot delete User A's favorite (404)
    const regB = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ name: 'User B', email: emailB, password })
      .expect(201);
    const tokenB = regB.body.data.accessToken as string;

    await request(app.getHttpServer())
      .delete(`/api/v1/favorites/${favId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);

    // 5. History recording + cursor pagination
    await request(app.getHttpServer())
      .post('/api/v1/history')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ location: COLOMBO_LOCATION })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/history')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ location: TOKYO_LOCATION })
      .expect(201);

    const page1 = await request(app.getHttpServer())
      .get('/api/v1/history?limit=1')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(page1.body.data).toHaveLength(1);
    expect(page1.body.data[0].location.name).toBe('Tokyo');
    expect(page1.body.pagination.hasMore).toBe(true);

    const page2 = await request(app.getHttpServer())
      .get(`/api/v1/history?limit=1&cursor=${encodeURIComponent(page1.body.pagination.nextCursor)}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(page2.body.data).toHaveLength(1);
    expect(page2.body.data[0].location.name).toBe('Colombo');
    expect(page2.body.pagination.hasMore).toBe(false);

    // 6. Preferences GET + PATCH + empty body 422
    const defaultPref = await request(app.getHttpServer())
      .get('/api/v1/preferences')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(defaultPref.body.data).toMatchObject({ units: 'metric', theme: 'system' });

    await request(app.getHttpServer())
      .patch('/api/v1/preferences')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({})
      .expect(422);

    const updatedPref = await request(app.getHttpServer())
      .patch('/api/v1/preferences')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ units: 'imperial', theme: 'dark' })
      .expect(200);
    expect(updatedPref.body.data).toMatchObject({ units: 'imperial', theme: 'dark' });

    // 7. Logout revokes session family
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', rotatedCookies)
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', rotatedCookies)
      .expect(401);
  });
});
