# TokenPilot — Production Deployment Report

Date: `2026-12-21`  
Product: **TokenPilot by Meterline**  
Repository: `https://github.com/anujpote17808/tokenpilot`  
Branch: `main`  
Deployed Commit: `22b20f80d7f00b1e2a4fdc6fa2fda6a54f74e8f2` (`22b20f8` — `fix: resolve TS2688 in shared workspace packages and allow esbuild builds`)

---

## 1. Live URLs & Deployment IDs

| Service | Platform | Live URL | Latest Deployment ID | Status |
| --- | --- | --- | --- | --- |
| Frontend (`apps/web`) | Vercel | https://tokenpilot-web.vercel.app | `dpl_2qJE4R98ig3snAbW4kPA5s5Moy1T` | **READY** (`production`) |
| Backend (`apps/api`) | Railway | https://tokenpilot-api-production.up.railway.app | `5afb240c-0a72-4c0f-89ab-583a5ed41132` | **SUCCESS** (`production`, region `ams`) |

Additional Vercel production/branch aliases:
- `https://tokenpilot-web-anuj-822a.vercel.app`
- `https://tokenpilot-web-git-main-anuj-822a.vercel.app`

> **Render status:** Skipped as requested (account service limit reached). No new Render service was created.

---

## 2. Root Causes Diagnosed & Fixed

1. **`TS2688: Cannot find type definition file for 'node'` (Commit `22b20f8`)**
   - `packages/shared`, `packages/model-catalog`, and `packages/cost-engine` extended `@tokenpilot/config/typescript/node.json` (`"types": ["node"]`), even though none of them use Node.js APIs or declare `@types/node`.
   - Locally, stale root `node_modules/@types/node` (left over from the pre-migration npm install) masked the failure until running on a clean checkout.
   - **Fix:** Added `@tokenpilot/config/typescript/library.json` (`"module": "NodeNext"`, `"moduleResolution": "NodeNext"`, `"lib": ["ES2022"]`, `"types": []`) and switched all three shared packages to extend it. Node-specific `apps/api` still extends `node.json` and declares `@types/node`; `apps/web` declares `@types/node`, `@types/react`, `@types/react-dom`, and `@types/three`.
2. **pnpm v10 blocked build script warning (Commit `22b20f8`)**
   - Added `onlyBuiltDependencies: [esbuild]` to `pnpm-workspace.yaml` so `esbuild`'s postinstall script runs cleanly under pnpm v10 (`--frozen-lockfile`).
3. **Railway domain target port mismatch (Fixed live)**
   - Railway injected `PORT=8080` and Fastify bound cleanly to `0.0.0.0:8080` (healthchecks succeeded), while the public domain `tokenpilot-api-production.up.railway.app` routed to port `4000` (returning `502 Application failed to respond`).
   - **Fix:** Updated Railway domain target port from `4000` → `8080`.
4. **CORS & `NEXT_PUBLIC_APP_URL` domain alignment (Fixed live & redeployed)**
   - Previously both services referenced only `https://tokenpilot-web-git-main-anuj-822a.vercel.app`.
   - **Fix:** Updated Railway `CORS_ORIGINS` to `https://tokenpilot-web.vercel.app,https://tokenpilot-web-git-main-anuj-822a.vercel.app`, set `NEXT_PUBLIC_APP_URL=https://tokenpilot-web.vercel.app` on both Railway and Vercel, and redeployed both services.

---

## 3. Hosting Configurations

### Backend — Railway (`tokenpilot-api`)
- **Project ID:** `24a21576-4bca-4428-8872-d9ac03ab92ff`
- **Service ID:** `943c827c-f211-424c-a161-a58f5ba5fc8e`
- **Environment ID:** `4ef22bf2-6015-4f0f-ac23-46eb94400257` (`production`)
- **Source:** GitHub `anujpote17808/tokenpilot` (`main`), root directory `""` (monorepo root)
- **Builder:** `RAILPACK` (`V3`)
- **Build Command:** `corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm build:api`
- **Start Command:** `node apps/api/dist/server.js`
- **Health Check Path:** `/api/health`
- **Domain Target Port:** `8080` (matches Railway-injected `PORT`)

### Frontend — Vercel (`tokenpilot-web`)
- **Project ID:** `prj_EDoDpNSRbPrWS2KSTjh4Ay7AQKe3`
- **Team ID:** `team_6OjtQHFAym5RTSVOKe5A7FQ0` (`anuj-822a`)
- **Framework:** Next.js (`16.5.3`, Node.js `22.x`)
- **First-party API proxy:** `/api/:path*` rewritten at build time to `INTERNAL_API_URL` (`https://tokenpilot-api-production.up.railway.app`)
- **SSO Protection:** Enabled on non-custom preview deployments (`all_except_custom_domains`); primary alias `https://tokenpilot-web.vercel.app` serves HTTP `200` publicly.

---

## 4. Environment Variable Names Configured (Values Never Logged)

### Railway (`tokenpilot-api` — `production`)
Configured:
- `NODE_ENV`
- `APP_SESSION_SECRET`
- `IP_HASH_SALT`
- `CORS_ORIGINS` (`https://tokenpilot-web.vercel.app,https://tokenpilot-web-git-main-anuj-822a.vercel.app`)
- `NEXT_PUBLIC_APP_URL` (`https://tokenpilot-web.vercel.app`)

Not yet configured on Railway (**action required for full persistence/AI/email**):
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- Optional AI Intake: `AI_PROVIDER`, `AI_MODEL`, `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY`
- Optional Email: `RESEND_API_KEY`, `RESEND_FROM_EMAIL`

*(Note: `API_PORT` and `API_HOST` are intentionally left unset so Railway's injected `PORT` and default `0.0.0.0` binding apply.)*

### Vercel (`tokenpilot-web` — `production` & `preview`)
Configured:
- `NEXT_PUBLIC_APP_URL` (`https://tokenpilot-web.vercel.app`)
- `INTERNAL_API_URL` (`https://tokenpilot-api-production.up.railway.app`)
- `NEXT_PUBLIC_API_URL` (empty — routes browser calls through first-party `/api/*` rewrite)

Zero backend secrets are configured in Vercel.

---

## 5. Clean-Checkout Verification Results (Commit `22b20f8`)

| Check | Result |
| --- | --- |
| `corepack pnpm install --frozen-lockfile` | **PASS** (`esbuild` postinstall executed, 0 warnings, lockfile unchanged) |
| `corepack pnpm -r --if-present lint` | **PASS** (6/6 workspace projects, 0 errors, 0 warnings) |
| Workspace package builds (`shared`, `model-catalog`, `cost-engine`) | **PASS** (0 `TS2688` errors) |
| `corepack pnpm -r --if-present typecheck` | **PASS** (6/6 workspace projects, 0 errors) |
| `corepack pnpm -r --if-present test` | **PASS** (**52/52** — `model-catalog`: 4, `cost-engine`: 12, `apps/web`: 10, `apps/api`: 26) |
| `corepack pnpm build:api` | **PASS** (`apps/api/dist/server.js` compiled cleanly) |
| `corepack pnpm --filter @tokenpilot/web build` | **PASS** (Next.js 16.5.3 Turbopack compiled & typechecked cleanly) |

---

## 6. Live Production Verification Results

| Check | Endpoint / Method | Result |
| --- | --- | --- |
| Landing page loads | `GET https://tokenpilot-web.vercel.app/` | **PASS** (`HTTP 200`) |
| Analyzer page loads | `GET https://tokenpilot-web.vercel.app/analyze` | **PASS** (`HTTP 200`) |
| Report preview page loads | `GET https://tokenpilot-web.vercel.app/report/preview` | **PASS** (`HTTP 200`) |
| Backend health check | `GET https://tokenpilot-api-production.up.railway.app/api/health` | **PASS** (`HTTP 200`, `status: "ok"`, `capabilities: { database: "missing_env", aiIntake: "missing_env", email: "missing_env" }`) |
| Backend readiness check | `GET https://tokenpilot-api-production.up.railway.app/api/ready` | **PASS** (`HTTP 200`, `status: "ready"`, `catalogLoaded: true`, `modelCount: 18`) |
| Frontend → Backend rewrite (`/api/health`) | `GET https://tokenpilot-web.vercel.app/api/health` | **PASS** (`HTTP 200`, proxied via Vercel to Railway) |
| Frontend → Backend rewrite (`/api/ready`) | `GET https://tokenpilot-web.vercel.app/api/ready` | **PASS** (`HTTP 200`, `modelCount: 18`) |
| Pricing catalog | `GET https://tokenpilot-web.vercel.app/api/pricing` | **PASS** (`HTTP 200`, `pricingSnapshotTag: "2026-12-v1"`, `modelCount: 18`) |
| Workload calculation | `POST https://tokenpilot-web.vercel.app/api/reports` | **PASS** (`HTTP 200`, deterministic savings calculated: `$360.00 → $2.98/mo`, `persisted: false`, `id: "preview"` because Supabase env vars are missing on Railway) |
| AI intake graceful fallback | `POST https://tokenpilot-web.vercel.app/api/intake` | **PASS** (`HTTP 503`, `code: "MISSING_API_KEY"`) |
| CORS allowlist (allowed origin) | `Origin: https://tokenpilot-web.vercel.app` | **PASS** (`access-control-allow-origin: https://tokenpilot-web.vercel.app`) |
| CORS allowlist (disallowed origin) | `Origin: https://evil.example.com` | **PASS** (no `access-control-allow-origin` header returned) |
| Security headers | Vercel + Railway responses | **PASS** (`Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cache-Control: no-store` on API, `X-Request-Id`) |
| Supabase DB persistence / auth cookies / sharing | `GET /api/reports/<uuid>` | **BLOCKED** (`HTTP 503` — `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are not yet set on Railway) |
| Live Playwright E2E against deployed URLs | — | **NOT RUN** (not executed against live URLs in this session; local E2E remains verified prior to push) |

---

## 7. Security Verification

- **HTTPS:** Enforced on both `https://tokenpilot-web.vercel.app` and `https://tokenpilot-api-production.up.railway.app` with HSTS (`max-age=63072000; includeSubDomains; preload`).
- **CORS:** Exact-origin allowlist verified live; disallowed origins rejected.
- **No exposed secrets:** Zero backend secrets in Vercel env vars, Git history, logs, or responses. Health/readiness endpoints expose only `configured` / `missing_env` flags.
- **Cookie configuration:** `tp_owner_session` is configured with `HttpOnly`, `SameSite=Lax`, and `Secure` when `NODE_ENV=production` (first-party via Vercel `/api/*` rewrite). Live persistence cookie issuance requires Supabase credentials on Railway.
- **Supabase RLS:** Existing schema untouched (8 tables with RLS enabled, 3 RPCs restricted to `service_role` as previously audited).

---

## 8. Remaining Blockers

1. **Add Supabase credentials on Railway** (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` in Railway → `tokenpilot-api` → Variables). Once added and redeployed, re-verify:
   - `GET /api/health` shows `capabilities.database: "configured"`.
   - `POST /api/reports` returns `201`, `persisted: true`, UUID `id`, and `Set-Cookie: tp_owner_session=...; HttpOnly; SameSite=Lax; Secure`.
   - `GET /api/reports/<id>` returns `403` without cookie/token and `200` with owner cookie.
   - Save report + sanitized `GET /api/share/<slug>` works end-to-end.
2. **Optional AI & Email keys on Railway**: Add `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` (matching `AI_PROVIDER`) for live AI intake, and `RESEND_API_KEY` + verified `RESEND_FROM_EMAIL` for report email delivery.
3. **Node.js runtime notice on Railway**: Railway runtime logs emitted `@supabase/supabase-js` deprecation warning for Node.js 20. Pin `NIXPACKS_NODE_VERSION` / Railpack Node version to `22` when convenient.
4. **Live browser E2E check**: After adding Supabase credentials, run a full browser pass (desktop + mobile) to confirm zero console errors and live persistence.

---

## 9. Exact Steps to Reproduce Deployment

1. Push to `main` (`https://github.com/anujpote17808/tokenpilot`).
2. **Railway (`apps/api`):** Connect `anujpote17808/tokenpilot` (`main`) with root directory empty, builder `RAILPACK`, build command `corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm build:api`, start command `node apps/api/dist/server.js`, healthcheck `/api/health`, target port `8080`, and configure `NODE_ENV`, `APP_SESSION_SECRET`, `IP_HASH_SALT`, `CORS_ORIGINS`, `NEXT_PUBLIC_APP_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (plus optional AI/Resend vars).
3. **Vercel (`apps/web`):** Connect `anujpote17808/tokenpilot` (`main`) with Framework Next.js, Root Directory `apps/web`, Build Command `cd ../.. && pnpm build:web`, and set `NEXT_PUBLIC_APP_URL=https://tokenpilot-web.vercel.app`, `INTERNAL_API_URL=https://tokenpilot-api-production.up.railway.app`, and `NEXT_PUBLIC_API_URL=""` **before** building.
