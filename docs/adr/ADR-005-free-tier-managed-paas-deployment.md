# ADR-005: Free-Tier Managed PaaS Production Deployment Strategy

## Status

Accepted

## Context

Atmos is a production-oriented software engineering portfolio platform that should remain publicly accessible and live-testable at **$0/month** while retaining full local Docker Compose reproducibility (`docker compose up --build`).

Free-tier managed platforms enforce operational constraints—specifically Render Free spin-down after 15 minutes of inactivity, Neon Free scale-to-zero with monthly compute-hour limits, Upstash Free TLS-only connections with idle socket reaping and a 500k/month command budget, and Vercel Hobby proxy behavior.

## Decision

Atmos targets the **$0/month Managed PaaS** stack for production while keeping Docker Compose for local development and evaluation:

- **Frontend:** Vercel Hobby (`apps/web`, Next.js App Router + `/api/v1/*` rewrite proxy).
- **Backend:** Render Free (`apps/api`, NestJS via `render.yaml` Blueprint).
- **PostgreSQL:** Neon Free (pooled `DATABASE_URL` via PgBouncer + `DIRECT_URL` for Prisma migrations).
- **Redis:** Upstash Free (`rediss://` TLS).

Operational safeguards built into the application:

1. **Liveness-only platform probes:** Render health checks target zero-dependency `GET /api/v1/health` (never `/health/ready`) so Neon stays asleep during idle periods and guest-only traffic.
2. **Fast non-blocking boot & cold-start UX:** NestJS binds `PORT` without blocking on external network handshakes; the frontend displays a transparent *"Waking up API service..."* banner if an initial request exceeds `3s` and performs 1 automatic retry on transient `502`/`504` wake-up timeouts.
3. **Upstash TLS & command efficiency:** `ioredis` configures TLS (`rediss://`), `enableReadyCheck: false`, `maxRetriesPerRequest: 2`, and error listeners; rate limiting uses a single atomic Lua command per HTTP request.

## Alternatives Considered

- **Single self-managed VPS:** Predictable always-on latency, but incurs monthly hosting cost and manual OS/TLS patching. Rejected for `$0/month` goal.
- **Always-on keep-alive cron pinging `/health/ready`:** Would exceed Neon Free compute-hour limits mid-month. Rejected.

## Consequences

- **Positive:** Zero monthly cost, automated git-push deploys with preview environments, real managed PostgreSQL + TLS Redis + CDN edge frontend.
- **Negative:** First request after 15 minutes of complete inactivity experiences a 30–50s Render Free cold start (mitigated via frontend UX indicator and automatic retry).
