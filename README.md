# Atmos

[![CI](https://github.com/thejitha-minindu/atmos-weather-platform/actions/workflows/ci.yml/badge.svg)](https://github.com/thejitha-minindu/atmos-weather-platform/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A production-oriented full-stack weather intelligence platform demonstrating clean frontend/backend separation, provider abstraction, two-tier Redis caching, ACID PostgreSQL persistence, secure authentication, rate limiting, structured observability, automated testing, Docker containerization, and CI/CD.

## Architecture

- **Frontend (`apps/web`):** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, TanStack Query, Recharts, Lucide, `next-themes`, and same-origin `/api/v1/*` rewrite proxy
- **Backend (`apps/api`):** NestJS 11, TypeScript, REST (`/api/v1`), Swagger/OpenAPI (`/api/docs`), Pino structured logging, RFC 7807 Problem Details
- **Shared Contracts (`packages/shared`):** Pure TypeScript domain models, WMO weather condition map, error codes, and deterministic unit converters
- **Database:** PostgreSQL 16 + Prisma ORM (Neon Free pooled + direct URLs in production)
- **Cache & Rate Limiting:** Redis 7 + two-tier fresh/stale envelope + single-flight coalescing + atomic Lua sliding-window limiter (Upstash Free TLS in production)
- **Weather & Geocoding Provider:** Open-Meteo (isolated behind backend `WeatherProvider` & `GeocodingProvider` interfaces)
- **Workspace & Tooling:** Node.js 22 LTS, plain `pnpm` workspaces, Docker Compose, GitHub Actions
- **Target Hosting (`$0/month`):** Vercel Hobby (Next.js) + Render Free (NestJS via `render.yaml`) + Neon Free (PostgreSQL) + Upstash Free (Redis)

## Quick Start (Local Development)

```bash
# 1. Copy environment variables
cp .env.example .env

# 2. Start PostgreSQL 16 & Redis 7
docker compose up -d postgres redis

# 3. Install dependencies, build shared contracts, generate Prisma client & apply schema
pnpm install
pnpm build:shared
pnpm db:generate
pnpm db:migrate

# 4. Run NestJS API (:4000) and Next.js Web (:3000) in parallel
pnpm dev
```

Or run the entire production stack via Docker Compose:

```bash
docker compose --profile fullstack up --build
```

- **Web App:** `http://localhost:3000`
- **API Base:** `http://localhost:4000/api/v1`
- **Swagger / OpenAPI Docs:** `http://localhost:4000/api/docs`
- **Liveness / Readiness / Metrics:** `/api/v1/health`, `/api/v1/health/ready`, `/api/v1/health/metrics`

## Quality & Verification Commands

```bash
pnpm lint               # ESLint across shared, api, web
pnpm typecheck          # Strict TypeScript check across all packages
pnpm test:unit          # Vitest (shared, web) + Jest (api)
pnpm test:integration   # Supertest integration suites (api)
pnpm test:e2e           # Playwright E2E suites (web)
pnpm build              # Production builds (shared -> api -> web)

# Benchmark cold MISS vs warm Redis HIT latency
API_BASE_URL=http://localhost:4000 node infrastructure/benchmarks/cache-benchmark.mjs
```

## Documentation

- [System Architecture](docs/architecture.md)
- [REST API Contract (`/api/v1`)](docs/api-contract.md)
- [Database Schema Specification](docs/database-schema.md)
- [Feature Specification](docs/features.md)
- Architecture Decision Records:
  - [ADR-001: Separate Frontend and Backend Applications](docs/adr/ADR-001-separate-frontend-backend.md)
  - [ADR-002: PostgreSQL and Redis Storage Split](docs/adr/ADR-002-postgresql-and-redis-data-split.md)
  - [ADR-003: Canonical Weather Caching and Two-Tier Stale Fallback](docs/adr/ADR-003-canonical-caching-and-stale-fallback.md)
  - [ADR-004: In-Memory JWT Access Tokens and First-Party Rotating Refresh Cookies](docs/adr/ADR-004-jwt-memory-and-httponly-refresh-rotation.md)
  - [ADR-005: Free-Tier Managed PaaS Production Deployment Strategy](docs/adr/ADR-005-free-tier-managed-paas-deployment.md)

## Implementation Roadmap

| Phase | Milestone | Status |
| :--- | :--- | :--- |
| Phase 0 | Documentation alignment, DB schema spec & ADRs | Done |
| Phase 1 | Monorepo bootstrap (`pnpm`), `packages/shared`, Docker Compose & CI | Done |
| Phase 2 | Backend Weather, Geocoding & two-tier Redis caching engine | Done |
| Phase 3 | Public Weather Dashboard & Recharts visualizations (`apps/web`) | Done |
| Phase 4 | PostgreSQL, Prisma schema & JWT + rotating cookie Auth | Done |
| Phase 5 | Favorites, cursor-paginated Search History & synced Preferences | Done |
| Phase 6 | Tiered Redis rate limiting, Observability & caching benchmark | Done |
| Phase 7 | Playwright E2E, production Dockerfiles & Vercel/Render/Neon/Upstash deploy | Done |
