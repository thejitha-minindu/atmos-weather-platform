# Atmos Database Schema Specification

**Database:** PostgreSQL 16 (Docker locally; Neon Free Serverless in production)  
**ORM:** Prisma  
**Status:** Accepted implementation baseline

---

## 1. Connection Architecture (Local & Neon Free)

Prisma is configured with dual connection URLs so runtime traffic uses Neon's PgBouncer pooler while migrations execute against the direct connection:

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}
```

- **Local development:** Both `DATABASE_URL` and `DIRECT_URL` point to the local Docker Compose PostgreSQL container.
- **Neon Free production:** `DATABASE_URL` points to the `-pooler` hostname with `?sslmode=require&pgbouncer=true&connect_timeout=15`, and `DIRECT_URL` points to the unpooled hostname with `?sslmode=require`.
- **Compute-hour conservation:** Public endpoints (`GET /api/v1/health`, `GET /api/v1/locations/search`, `GET /api/v1/weather`) never touch PostgreSQL, allowing Neon to scale to zero during guest-only traffic.

---

## 2. Tables & Relationships

```text
users (1) ──── (0..N) refresh_sessions
users (1) ──── (1)    user_preferences
users (1) ──── (0..20) favorite_locations
users (1) ──── (0..100) search_history
```

### 2.1 `users`

| Column | PostgreSQL Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK`, default `gen_random_uuid()` | External API user identifier |
| `name` | `VARCHAR(80)` | `NOT NULL` | Trimmed display name (2–80 chars) |
| `email` | `VARCHAR(254)` | `NOT NULL`, `UNIQUE` | Canonical lowercased trimmed email |
| `password_hash` | `TEXT` | `NOT NULL` | Argon2id PHC string |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | UTC audit timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | Managed by Prisma `@updatedAt` |

### 2.2 `refresh_sessions`

Stores hashed opaque refresh tokens grouped by session family to support token rotation, multi-tab race grace windows, and stolen-token reuse revocation.

| Column | PostgreSQL Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK`, default `gen_random_uuid()` | Public session ID part of `<sessionId>.<secret>` |
| `user_id` | `UUID` | `FK -> users(id) ON DELETE CASCADE` | Owner |
| `family_id` | `UUID` | `NOT NULL` | Shared across rotations of one login session |
| `token_hash` | `CHAR(64)` | `NOT NULL` | Hex SHA-256 hash of secret token part |
| `replaced_by_id` | `UUID` | `NULL` | Points to successor session after rotation |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | 14-day default sliding expiry |
| `revoked_at` | `TIMESTAMPTZ` | `NULL` | Non-null once rotated, logged out, or revoked |
| `user_agent` | `VARCHAR(512)` | `NULL` | Diagnostic client header (truncated) |
| `ip_hash` | `CHAR(64)` | `NULL` | Salted SHA-256 of client IP |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | |

**Indexes:**
- `idx_refresh_sessions_user_id (user_id)`
- `idx_refresh_sessions_family_id (family_id)`
- `idx_refresh_sessions_expires_at (expires_at)`

### 2.3 `user_preferences`

Created atomically inside the user registration transaction so `GET /api/v1/preferences` never returns `404` for an existing user.

| Column | PostgreSQL Type | Constraints | Notes |
| --- | --- | --- | --- |
| `user_id` | `UUID` | `PK`, `FK -> users(id) ON DELETE CASCADE` | 1:1 with `users` |
| `units` | `UnitsSystem` enum | `NOT NULL`, default `'metric'` | `'metric' | 'imperial'` |
| `theme` | `ThemePreference` enum | `NOT NULL`, default `'system'` | `'light' | 'dark' | 'system'` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | UTC audit timestamp |

### 2.4 `favorite_locations`

Stores a validated location snapshot plus normalized 4-decimal coordinates for exact deduplication without IEEE-754 floating-point drift.

| Column | PostgreSQL Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK`, default `gen_random_uuid()` | |
| `user_id` | `UUID` | `FK -> users(id) ON DELETE CASCADE` | Owner |
| `external_id` | `VARCHAR(128)` | `NOT NULL` | Provider-derived opaque ID |
| `name` | `VARCHAR(120)` | `NOT NULL` | City/location name |
| `admin1` | `VARCHAR(120)` | `NULL` | Region/state/province |
| `country` | `VARCHAR(120)` | `NOT NULL` | Country name |
| `country_code` | `CHAR(2)` | `NOT NULL` | ISO 3166-1 alpha-2 uppercase |
| `normalized_lat` | `DECIMAL(8, 4)` | `NOT NULL` | Rounded to 4 decimals for uniqueness |
| `normalized_lon` | `DECIMAL(9, 4)` | `NOT NULL` | Rounded to 4 decimals for uniqueness |
| `display_lat` | `DECIMAL(9, 6)` | `NOT NULL` | Validated coordinate (up to 6 decimals) |
| `display_lon` | `DECIMAL(10, 6)` | `NOT NULL` | Validated coordinate (up to 6 decimals) |
| `timezone` | `VARCHAR(64)` | `NOT NULL` | IANA timezone name |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | |

**Constraints & Indexes:**
- `uq_favorites_user_coords UNIQUE (user_id, normalized_lat, normalized_lon)` -> maps Prisma `P2002` to `409 FAVORITE_ALREADY_EXISTS`.
- `idx_favorites_user_created (user_id, created_at DESC)`.

### 2.5 `search_history`

| Column | PostgreSQL Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK`, default `gen_random_uuid()` | Tie-breaker for keyset cursor |
| `user_id` | `UUID` | `FK -> users(id) ON DELETE CASCADE` | Owner |
| `external_id` | `VARCHAR(128)` | `NOT NULL` | |
| `name` | `VARCHAR(120)` | `NOT NULL` | |
| `admin1` | `VARCHAR(120)` | `NULL` | |
| `country` | `VARCHAR(120)` | `NOT NULL` | |
| `country_code` | `CHAR(2)` | `NOT NULL` | |
| `normalized_lat` | `DECIMAL(8, 4)` | `NOT NULL` | Used for 5-minute coalescing |
| `normalized_lon` | `DECIMAL(9, 4)` | `NOT NULL` | Used for 5-minute coalescing |
| `display_lat` | `DECIMAL(9, 6)` | `NOT NULL` | |
| `display_lon` | `DECIMAL(10, 6)` | `NOT NULL` | |
| `timezone` | `VARCHAR(64)` | `NOT NULL` | |
| `searched_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` | |

**Indexes:**
- `idx_search_history_cursor (user_id, searched_at DESC, id DESC)` — supports deterministic keyset pagination using opaque Base64URL cursor `{ "s": "<ISO>", "id": "<uuid>" }`.

---

## 3. Transactional & Retention Invariants

1. **Atomic account creation:** `POST /api/v1/auth/register` runs in `prisma.$transaction` to create `users`, `user_preferences`, and the initial `refresh_sessions` row together.
2. **Race-safe 20-favorite cap:** `POST /api/v1/favorites` locks the user row (`SELECT id FROM users WHERE id = $1::uuid FOR UPDATE`) inside a transaction before counting existing favorites; if count >= 20, returns `422 FAVORITE_LIMIT_REACHED`.
3. **History coalescing & retention:** `POST /api/v1/history` checks whether the user's most recent entry within the past **5 minutes** matches `(normalized_lat, normalized_lon)` and updates `searched_at` in place rather than duplicating noise. After insertion, any entries beyond the newest **100** per user are pruned.
4. **Strict user scoping:** Every read/delete of `favorite_locations` or `search_history` filters by `WHERE id = $id AND user_id = $currentUserId`, returning `404 RESOURCE_NOT_FOUND` on zero affected rows to prevent cross-user ID enumeration.
