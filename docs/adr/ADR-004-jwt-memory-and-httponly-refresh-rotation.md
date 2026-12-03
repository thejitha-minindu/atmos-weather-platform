# ADR-004: In-Memory JWT Access Tokens and First-Party Rotating Refresh Cookies

## Status

Accepted

## Context

Atmos needs secure authentication across a standalone Next.js frontend (Vercel) and NestJS backend (Render) while defending against XSS token theft, CSRF on cookie-authenticated endpoints, third-party cookie blocking in modern browsers (Safari ITP, Firefox ETP, Brave), and concurrent tab refresh race conditions.

## Decision

1. **In-Memory Short-Lived JWT Access Token (15 minutes):** Sent via `Authorization: Bearer <token>`, stored exclusively in client memory (never `localStorage` or `sessionStorage`).
2. **Host-Only Rotating Refresh Cookie (14 days):** Opaque token `<sessionId>.<32ByteRandomBase64Url>` stored in a `HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth` cookie with **no `Domain` attribute**. Only `SHA-256(secret)` is stored in PostgreSQL (`refresh_sessions`).
3. **Same-Origin Next.js Rewrite Proxy:** Browser requests target `/api/v1/*` on the Next.js origin, which rewrites to `${API_UPSTREAM_URL}/api/v1/*`. Browsers therefore treat the refresh cookie as a first-party cookie on the frontend domain even when frontend and backend are hosted on separate PaaS domains (`*.vercel.app` and `*.onrender.com`).
4. **CSRF Defense:** `POST /api/v1/auth/refresh` and `POST /api/v1/auth/logout` verify the `Origin` header against an explicit `ALLOWED_ORIGINS` list (not `req.headers.host`, which changes across the proxy).
5. **Rotation Reuse Detection & Race Protection:** Each refresh rotates to a new `RefreshSession` inside the same `familyId`. The frontend uses a single-flight refresh mutex to coalesce parallel `401` retries, and the backend permits a **10-second multi-tab grace window** for the immediately preceding rotated session before treating reuse as compromise and revoking the entire `familyId`.
6. **Password Hashing:** Argon2id with timing-safe dummy-hash verification on unknown login emails.

## Alternatives Considered

- **Access + Refresh tokens in `localStorage`:** Vulnerable to full session exfiltration via any XSS. Rejected.
- **Cross-site `SameSite=None; Secure` cookies directly to `*.onrender.com`:** Blocked by default in Safari and privacy-focused browsers; increases CSRF surface. Rejected.
- **Stateless non-revocable refresh JWTs:** Cannot revoke compromised sessions or detect token replay. Rejected.

## Consequences

- **Positive:** Strong XSS & CSRF defense-in-depth, zero third-party cookie breakage on Vercel + Render, clean multi-tab reliability, and server-side session revocation.
- **Negative:** Requires one `/api/v1/auth/refresh` call on hard page reload to rehydrate the in-memory access token, and requires keeping `ALLOWED_ORIGINS` synchronized with deployed frontend origins.
