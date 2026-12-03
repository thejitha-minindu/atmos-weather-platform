# ADR-002: PostgreSQL and Redis Storage Split

## Status

Accepted

## Context

Atmos manages two fundamentally different categories of data:

1. **Durable relational user data:** Accounts, hashed refresh sessions, saved favorite locations (capped at 20 with coordinate uniqueness), search history (cursor-paginated), and user preferences (1:1 with user accounts).
2. **Ephemeral, latency-sensitive operational data:** Normalized Open-Meteo weather forecasts, geocoding search results, and sliding-window API rate-limit counters.

Storing cached weather payloads in PostgreSQL would create unnecessary write amplification and keep serverless PostgreSQL (Neon Free) awake during guest-only browsing, consuming monthly compute hours. Conversely, storing user favorites or sessions exclusively in Redis risks silent data loss on eviction or restart.

## Decision

Atmos separates persistence strictly by durability:

- **PostgreSQL 16 (via Prisma ORM)** is the sole source of truth for `users`, `refresh_sessions`, `user_preferences`, `favorite_locations`, and `search_history`.
- **Redis 7 (local Docker / Upstash TLS in production)** stores only temporary weather caches, geocoding caches, and atomic sliding-window rate-limit state.
- Public endpoints (`GET /api/v1/health`, `GET /api/v1/locations/search`, `GET /api/v1/weather`) never touch PostgreSQL.

## Alternatives Considered

- **PostgreSQL only (unlogged cache table):** Avoids running Redis, but wakes Neon Free on every guest weather request and adds DB load for rate-limiting writes. Rejected.
- **MongoDB + Redis:** Relational invariants (unique `(user_id, normalized_lat, normalized_lon)`, cascade deletes, row-locked favorite caps, transactional registration) fit PostgreSQL much more naturally. Rejected.

## Consequences

- **Positive:** Guest weather traffic incurs zero PostgreSQL compute hours; strong ACID guarantees protect user state; Redis can be flushed at any time without data loss.
- **Negative:** Two backing stores must be provisioned locally (Docker Compose) and in production (Neon + Upstash).
