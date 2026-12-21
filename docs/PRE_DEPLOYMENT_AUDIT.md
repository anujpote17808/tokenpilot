# TokenPilot Pre-Deployment Audit

Date: `2026-12-21`  
Repository: `/Users/anujpote178/.gemini/antigravity/scratch/tokenpilot`  
Branch: `main`  
Audited commit: `47f997b refactor: decouple TokenPilot into pnpm monorepo`

> No commits, pushes, deployments, or unnecessary code changes were performed during this audit. Live cloud integrations (Supabase, Resend, LLM providers) were **not** tested against real credentials because none are provisioned in this environment.

---

## 1. Checks Performed & Actual Results

| Check | Command / Method | Result |
| --- | --- | --- |
| Git state & commit | `git status`, `git log -n 5 --oneline --decorate` | **PASS** — clean working tree at `47f997b` (`8b81e6e`, `79aa416` prior) |
| Tracked secret files | `git ls-files \| grep -E '\.env\|pem$\|key$\|secret\|credentials'` | **PASS** — only `.env.example` tracked |
| Secret pattern scan | `git log --all -p -S "sk-"` + regex grep (`sk-`, `eyJ`, `re_`, `AIza`) | **PASS** — zero real keys; only test fixture `"sk-super-secret-value"` in `apps/api/tests/api-integration.test.ts` |
| `.gitignore` audit | Manual read of `.gitignore` | **PASS (minor hardening note)** — excludes `.env`, `.env.*` (except `.env.example`), `node_modules/`, `.pnpm-store/`, `.next/`, `dist/`, `out/`, `build/`, `*.tsbuildinfo`, `coverage/`, Playwright outputs |
| Frontend boundary | Inspected `apps/web/package.json`, `apps/web/src/`, `.next/routes-manifest.json` | **PASS** — zero backend SDKs (`@supabase/supabase-js`, `resend`, `@tokenpilot/cost-engine`, LLM SDKs), zero `/api/*` route handlers in Next.js |
| Lint | `corepack pnpm -r --if-present lint` | **PASS** — 0 errors, 0 warnings (6/6 workspace projects) |
| Typecheck | `corepack pnpm -r --if-present typecheck` | **PASS** — 0 errors (6/6 workspace projects) |
| Unit / Component / API Tests | `corepack pnpm -r --if-present test` | **PASS** — **52/52 tests** (`model-catalog`: 4, `cost-engine`: 12, `apps/web`: 10, `apps/api`: 26) |
| Backend Build | `corepack pnpm --filter @tokenpilot/api build` | **PASS** — `tsc -p tsconfig.build.json` clean |
| Frontend Build | `corepack pnpm --filter @tokenpilot/web build` | **PASS** — Next.js 16.5.3 Turbopack build clean (386ms compile, 1626ms TS) |
| E2E Tests (Desktop + Mobile) | `corepack pnpm --filter @tokenpilot/web test:e2e` | **PASS** — **8/8 tests** in 3.9s (4 Chromium + 4 Mobile Chrome Pixel 5) against real decoupled Fastify API (`:4000`) + Next.js web (`:3000`) |
| CI Workflow audit | Manual read of `.github/workflows/ci.yml` | **PASS** — runs `pnpm install --frozen-lockfile`, `lint`, `typecheck`, `test`, `build`, Playwright install, and `test:e2e` on push/PR to `main` |

*Environment note*: On this host, `corepack enable pnpm` could not symlink into `/usr/local/bin`, so commands ran via `corepack pnpm`. `lint` and `typecheck` passed inside the standard sandbox; `test`, `build`, and `test:e2e` ran outside the sandbox for Vitest `jsdom` resolution and loopback TCP (`127.0.0.1`).

---

## 2. Security Findings

### Verified Controls (PASS)
- **No secrets committed**: No `.env` files, keys, or tokens are tracked or present in Git history.
- **Strict frontend/backend separation**: `apps/web/src/` references only `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_API_URL`, and server-only `INTERNAL_API_URL`. Mentions of `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `RESEND_API_KEY` in `apps/web/src/features/report/save-report-panel.tsx` (lines 103–105, 123) are static user-facing configuration hints only.
- **CORS**: Explicit allowlist in `apps/api/src/config/env.ts` & `apps/api/src/plugins/security.ts` (`credentials: true`, methods `GET`, `POST`, `OPTIONS`, no wildcard origins). Verified by integration tests.
- **Cookies**: `tp_owner_session` uses `httpOnly: true`, `sameSite: "lax"`, `secure: process.env.NODE_ENV === "production"`, `path: "/"`, 30-day `maxAge`.
- **Rate limiting & validation**: Fixed-window per-IP rate limiting via daily-salted SHA-256 IP hashes (`check_rate_limit` Postgres RPC when DB configured; process-local fallback otherwise): `intake` 10/10m, `create_report` 30/10m, `save_report` 8/10m, `price_alert` 10/10m. Body limits: `16 KB` on `/api/intake`, `64 KB` globally & on `/api/reports`. All payloads/params validated with shared Zod schemas.
- **Error handling & headers**: Centralized Fastify error handler returns `{ code, error, requestId }`, hides stack traces/internal errors, and sets `X-Request-Id`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Cache-Control: no-store`.
- **$5/day atomic AI budget**: `public.try_reserve_llm_budget` locks `llm_usage_daily` with `FOR UPDATE` before checking `(v_reserved + p_estimated_usd) > p_cap_usd` and incrementing `reserved_usd` / `request_count`. `public.reconcile_llm_budget` reconciles post-call spend (refunds transient/timeout failures; retains reservation on malformed model JSON). `AI_DAILY_BUDGET_USD` is clamped strictly to `(0, 5]`.
- **Secure expiring report access tokens**: 32-byte CSPRNG tokens (`base64url`), stored exclusively as SHA-256 digests (`report_access_tokens.token_hash`), 30-day expiry returning HTTP `410 TOKEN_EXPIRED`, `used_at` recorded on valid use, raw token never returned in API JSON responses.
- **Supabase RLS & RPC lockdown**: All 8 tables enable RLS. Only `model_pricing_snapshots` permits `SELECT` for `anon`/`authenticated` (`WHERE is_active = true`). The other 7 tables (`reports`, `workload_lines`, `email_leads`, `report_access_tokens`, `price_alert_subscriptions`, `llm_usage_daily`, `rate_limit_buckets`) are deny-all default. All 3 RPCs use `SECURITY DEFINER`, `SET search_path = public`, revoke from `PUBLIC, anon, authenticated`, and grant exclusively to `service_role`.
- **Migration idempotency**: `supabase/migrations/0001_initial_schema.sql` uses `IF NOT EXISTS`, `CREATE OR REPLACE FUNCTION`, and `DROP POLICY IF EXISTS`.

### Minor / Advisory Findings (Non-Blocking Code Notes)
1. **Build-time Next.js rewrite destination (`INTERNAL_API_URL`)**: `apps/web/.next/routes-manifest.json` bakes the `/api/:path*` rewrite destination (`http://127.0.0.1:4000/api/:path*` locally) during `next build`. **On Vercel, `INTERNAL_API_URL` MUST be set before running the production build**, and changing the backend URL requires triggering a redeploy.
2. **Cross-origin cookie caveat (`SameSite=Lax`)**: Keep `NEXT_PUBLIC_API_URL` empty on Vercel so browser calls go through the first-party `/api/*` rewrite proxy. If `NEXT_PUBLIC_API_URL` is pointed directly at a different registrable domain (e.g., `*.onrender.com` from `*.vercel.app`), modern browsers will not send `SameSite=Lax` cookies on cross-site fetch requests.
3. **`.gitignore` hardening (applied)**: Added defensive exclusions for `*.pem`, `*.key`, `credentials.json`, and `service-account*.json` (none exist in the repository).
4. **Owner session hash comparison**: `apps/api/src/database/reports.repository.ts:180` compares SHA-256 hex digests with `===`; `timingSafeEqualHex` already exists in `apps/api/src/utils/tokens.ts` and could be reused for strict consistency (low risk for high-entropy SHA-256 digests).
5. **Conservative flat LLM cost reconciliation**: `apps/api/src/services/ai-intake.ts` estimates actual call cost at `$2/$10 per 1M` tokens rather than provider-specific token billing tables. Acceptable for a conservative `$5/day` safety cap.
6. **Non-blocking stderr warnings during local runs**:
   - Ephemeral rate-limit salt warning in `apps/api` when neither `IP_HASH_SALT` nor `APP_SESSION_SECRET` is set (expected in unconfigured local/CI runs; goes away once secrets are configured in production).
   - Recharts `width(0) and height(0)` warning in `apps/web` jsdom unit tests (no layout engine in jsdom).
   - Minor npm env config warnings (`recursive`, `verify-deps-before-run`, `_jsr-registry`) when Playwright's `webServer` spawns `npx next start` inside pnpm.

---

## 3. Missing Environment Variables (Local Environment)

None of the following production secrets/services are configured locally (expected; do not commit them):

**Backend (`apps/api` — Render)**
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `APP_SESSION_SECRET` (generate with `openssl rand -hex 32`)
- `IP_HASH_SALT` (generate with `openssl rand -hex 32`)
- `CORS_ORIGINS` (production Vercel origin, no trailing slash)
- `NEXT_PUBLIC_APP_URL` (production Vercel origin, used for email/share links)
- `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` (matching `AI_PROVIDER`)
- `RESEND_API_KEY` & verified `RESEND_FROM_EMAIL` (optional but required for email delivery)

**Frontend (`apps/web` — Vercel)**
- `NEXT_PUBLIC_APP_URL` (production Vercel origin)
- `INTERNAL_API_URL` (production Render API origin — **must be set before build**)
- `NEXT_PUBLIC_API_URL` (leave **empty** to use the first-party `/api/*` rewrite proxy)

---

## 4. Deployment Blockers (Operational — Must Complete Before Launch)

1. **Provision Supabase & apply migration**: Run `supabase/migrations/0001_initial_schema.sql` against the production Supabase PostgreSQL database and verify RLS/grants.
2. **Set Render secrets & health checks**: Deploy `apps/api` from repo root (`corepack enable && pnpm install --frozen-lockfile && pnpm build:api`, start `node apps/api/dist/server.js`), set all backend env vars above (including `NODE_ENV=production` and `CORS_ORIGINS`), and configure health checks for `/api/health` and `/api/ready`.
3. **Set Vercel env vars before first production build**: Configure Root Directory = `apps/web`, Build Command = `cd ../.. && pnpm build:web`, and set `NEXT_PUBLIC_APP_URL` + `INTERNAL_API_URL` (pointing to the deployed Render URL) before triggering build.
4. **Verify Resend sender domain** (if enabling report email delivery) and confirm `RESEND_API_KEY` + `RESEND_FROM_EMAIL`.
5. **Run live post-deploy smoke tests**: Verify `/api/health`, `/api/ready`, `/api/pricing`, report creation returning HTTP `201` with `persisted: true`, `HttpOnly` cookie scoping, private `/report/:id` access control (403 without cookie/token, 200 with valid cookie/token), email save + duplicate handling, sanitized `/share/:slug` + OG image, and (if configured) live AI intake.

---

## 5. Final Readiness Assessment

**Status: Codebase READY for staging/production deployment once external infrastructure & environment variables are provisioned.**

- Automated code quality, security boundaries, unit/component/API integration tests (**52/52**), production builds (`apps/api` + `apps/web`), and E2E tests (**8/8** desktop + mobile) all **PASS** cleanly on commit `47f997b`.
- Live cloud integration (Supabase Postgres, Resend email delivery, live LLM provider intake) has **not** yet been verified end-to-end and must be validated immediately after deploying with real environment variables.
