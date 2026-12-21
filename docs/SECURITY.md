# TokenPilot Security Architecture

## Physical Separation Boundary

- **`apps/web` (Browser + Next.js Frontend)**: Contains **zero** privileged credentials, **zero** Supabase SDK imports, **zero** Resend imports, **zero** LLM provider SDKs, and **zero** independent pricing math. Only `NEXT_PUBLIC_*` configuration may enter the client bundle.
- **`apps/api` (Fastify Backend)**: Owns all business operations, validation, rate limiting, session/token hashing, LLM intake calls, database writes, and email dispatch.

## Controls Implemented

1. **No Mandatory Login Before Results**: Anonymous workload calculation requires no account; ownership is tracked via an `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookie (`tp_owner_session`) stored server-side solely as a SHA-256 hash (`owner_session_hash`).
2. **CSPRNG Expiring Access Tokens**: `saveLeadAndIssueToken()` generates 32-byte CSPRNG tokens (`base64url`), delivers the raw token exclusively inside the Resend email link, and persists only `sha256Hex(rawToken)` with a 30-day `expires_at`. Expired tokens return HTTP `410 TOKEN_EXPIRED`.
3. **Public / Private Data Isolation**:
   - `GET /api/share/:slug` selects an explicit allowlist of columns from `reports` (`WHERE is_public = true`) and `workload_lines`.
   - `email_leads`, `report_access_tokens`, `price_alert_subscriptions`, and `owner_session_hash` are never queried or serialized in public responses.
   - `sanitizePublicLabel()` scrubs accidental emails and URLs from workload line labels before persistence and calculation.
4. **Input Validation & Body Limits**:
   - All request payloads, UUID params, and share slugs validated via shared Zod schemas (`@tokenpilot/shared`).
   - Route-level body limits: `16 KB` on `/api/intake`, `64 KB` on `/api/reports`.
5. **Rate Limiting & Ephemeral Fallback**:
   - Per-IP fixed-window rate limits keyed by daily-salted SHA-256 IP hashes (`hashIpForRateLimit`).
   - Uses Postgres `check_rate_limit` RPC when Supabase is configured; falls back to in-memory buckets when DB is absent.
   - `getSessionSecret()` throws in production if `APP_SESSION_SECRET` is missing; rate-limit IP hashing uses an ephemeral per-process CSPRNG salt with a one-time warning when neither `IP_HASH_SALT` nor `APP_SESSION_SECRET` is provisioned so stateless preview and `503 MISSING_API_KEY` fallbacks remain operational.
6. **Hard `$5.00/day` AI Budget Guard**:
   - Atomic Postgres reservation (`try_reserve_llm_budget`) before any outbound LLM call; post-call reconciliation (`reconcile_llm_budget`) refunds failed/timed-out calls while preserving reservation on malformed model output.
7. **HTTP Security & CORS**:
   - Explicit CORS allowlist (`CORS_ORIGINS`), `credentials: true`, `X-Request-Id`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and HSTS on `apps/web`.
8. **Safe Error Handling & Logging**:
   - Centralized Fastify error handler returns typed `{ code, error, requestId }` JSON and never leaks exception messages, stack traces, or environment secrets.
