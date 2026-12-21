# TokenPilot API Reference (`apps/api`)

Base URL:
- Local development: `http://127.0.0.1:4000` (or proxied through Next.js at `http://127.0.0.1:3000/api/*`)
- Production: configured via `NEXT_PUBLIC_API_URL` / `INTERNAL_API_URL`

All endpoints return JSON, include `X-Request-Id`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Cache-Control: no-store` (except `/api/pricing`, cached for 5 minutes).

## Consistent Error Format

```json
{
  "code": "VALIDATION_ERROR",
  "error": "Human-readable message",
  "requestId": "uuid",
  "issues": [{ "path": "lines.0.monthlyRequests", "message": "Cannot be negative." }]
}
```

Shared error codes live in `@tokenpilot/shared` (`API_ERROR_CODES`). Internal exception messages and stack traces are never returned to callers.

---

## Endpoints

### `GET /api/health`
Liveness check. Returns capability status (`configured` | `missing_env`) with zero secrets exposed.

### `GET /api/ready`
Readiness check. Verifies model catalog is loaded (`200 ready` or `503 degraded`) and reports safe dependency status.

### `GET /api/pricing`
Returns the verified model catalog snapshot (`pricingSnapshotTag`, `verifiedAt`, `modelCount`, `providers`, `models`). Cached with `public, max-age=300`.

### `POST /api/intake`
Optional plain-English workload extraction. Body limit: `16 KB`. Rate limit: `10 req / 10 min` per hashed IP. Hard server-side `$5.00/day` budget cap.

Request:
```json
{ "description": "40,000 monthly chat requests on GPT-class model..." }
```
Responses:
- `200`: Structured `AIIntakeResponse` (`lines`, `globalMissingInformation`, `summary`) with `inferredFields` and `missingInformation`.
- `400`: `VALIDATION_ERROR`
- `413`: `INPUT_TOO_LARGE`
- `429`: `RATE_LIMITED` (with `Retry-After`) or `BUDGET_EXHAUSTED`
- `502`: `INVALID_JSON` / `SCHEMA_MISMATCH` / `PROVIDER_ERROR`
- `503`: `MISSING_API_KEY` (manual entry remains available)
- `504`: `PROVIDER_TIMEOUT`

### `POST /api/reports`
Runs the authoritative deterministic cost engine (`@tokenpilot/cost-engine`). Body limit: `64 KB`. Rate limit: `30 req / 10 min` per hashed IP.

Responses:
- `201`: `{ persisted: true, id, publicSlug, calculation }` + sets `HttpOnly`, `SameSite=Lax`, `Secure` (prod) `tp_owner_session` cookie.
- `200`: `{ persisted: false, id: "preview", publicSlug: null, calculation, notice }` when Supabase is unconfigured (honest stateless fallback).
- `400`: `VALIDATION_ERROR` / `CALCULATION_ERROR`
- `429`: `RATE_LIMITED`
- `500`: `DATABASE_ERROR`

### `GET /api/reports/:id`
Retrieves a private report. Requires either the matching `tp_owner_session` HttpOnly cookie or a valid non-expired `?token=...` access token.

Responses:
- `200`: `StoredPublicReport`
- `400`: `INVALID_ID`
- `403`: `UNAUTHORIZED`
- `410`: `TOKEN_EXPIRED`
- `503`: `DATABASE_NOT_CONFIGURED`

### `POST /api/reports/:id/save`
Captures lead email/metadata in isolated private `email_leads`, toggles `is_public`, issues a 30-day CSPRNG access token (SHA-256 hash stored only), and attempts Resend transactional email delivery. Rate limit: `8 req / 10 min`.

Responses:
- `200`: `{ saved, duplicate, publicSlug, shareUrl, expiresAt, emailSent, emailStatus }`
- `400`: `INVALID_ID` / `VALIDATION_ERROR`
- `403`: `UNAUTHORIZED`
- `429`: `RATE_LIMITED`
- `503`: `DATABASE_NOT_CONFIGURED`

### `GET /api/share/:slug`
Strictly public lookup (`WHERE is_public = true`). Returns allowlisted report + workload lines only — never emails, company names, roles, spend bands, session hashes, or tokens.

Responses:
- `200`: `StoredPublicReport`
- `400`: `INVALID_SLUG`
- `404`: `NOT_FOUND`
- `503`: `DATABASE_NOT_CONFIGURED`

### `POST /api/alerts`
Subscribes an email to price-change alerts (`price_alert_subscriptions`). Handles duplicates gracefully via upsert. Rate limit: `10 req / 10 min`.

Responses:
- `200`: `{ subscribed: true, duplicate }`
- `400`: `VALIDATION_ERROR`
- `429`: `RATE_LIMITED`
- `503`: `DATABASE_NOT_CONFIGURED`
