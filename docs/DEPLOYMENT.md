# TokenPilot Deployment Guide

Frontend (`apps/web`) and backend (`apps/api`) are independently deployable while sharing `@tokenpilot/shared`, `@tokenpilot/model-catalog`, and `@tokenpilot/cost-engine` inside this pnpm workspace.

## 1. Database — Supabase PostgreSQL

1. Create a Supabase project.
2. Run [`supabase/migrations/0001_initial_schema.sql`](../supabase/migrations/0001_initial_schema.sql) in the SQL Editor (or via `supabase db push`).
3. Confirm RLS is enabled on all 8 tables and `anon`/`authenticated` have zero write access.
4. Save `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` exclusively for the backend (`apps/api`).

## 2. Backend — Railway (or Render / Fly.io / Node host)

- **Root directory**: repository root (required for pnpm workspace packages and `pnpm-lock.yaml`).
- **Package manager**: `pnpm@10.12.1` (via `corepack enable`).
- **Build command**:
  ```bash
  corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm build:api
  ```
  - `--prod=false` ensures TypeScript (`devDependencies`) is installed even when `NODE_ENV=production` is set during builds.
  - Shared packages (`@tokenpilot/shared`, `@tokenpilot/model-catalog`, `@tokenpilot/cost-engine`) extend `@tokenpilot/config/typescript/library.json` (`"types": []`), so they build cleanly on isolated pnpm installs without needing `@types/node`. Only Node.js targets (`apps/api`) extend `node.json` (`"types": ["node"]`) and declare `@types/node`.
  - `pnpm-workspace.yaml` explicitly allows `esbuild` via `onlyBuiltDependencies` for pnpm v10.
- **Start command**:
  ```bash
  node apps/api/dist/server.js
  ```
- **Port & host binding**: Leave `API_PORT` and `API_HOST` unset on Railway/Render so the server binds to `0.0.0.0` and respects the platform-injected `PORT`.
- **Health check path**: `/api/health` (liveness) and `/api/ready` (readiness).
- **Required/optional environment variables**:
  - `NODE_ENV=production`
  - `NEXT_PUBLIC_APP_URL=https://your-web-domain.vercel.app`
  - `CORS_ORIGINS=https://your-web-domain.vercel.app`
  - `SUPABASE_URL=...`
  - `SUPABASE_SERVICE_ROLE_KEY=...`
  - `APP_SESSION_SECRET=<openssl rand -hex 32>`
  - `IP_HASH_SALT=<openssl rand -hex 32>`
  - `AI_PROVIDER=openai` (`openai` | `anthropic` | `gemini`)
  - `AI_DAILY_BUDGET_USD=5.00`
  - `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY`
  - `RESEND_API_KEY`
  - `RESEND_FROM_EMAIL=TokenPilot by Meterline <reports@yourdomain.com>`

## 3. Frontend — Vercel

- **Framework Preset**: Next.js
- **Root Directory**: `apps/web`
- **Install Command**: `corepack enable && pnpm install --frozen-lockfile` (run from repo root automatically by Vercel monorepo detection)
- **Build Command**: `cd ../.. && pnpm build:web` (builds shared workspace packages before Next.js)
- **Environment variables** (**set before triggering the production build** because `next.config.ts` bakes the `/api/:path*` rewrite destination at build time):
  - `NEXT_PUBLIC_APP_URL=https://your-web-domain.vercel.app`
  - `INTERNAL_API_URL=https://your-api-domain.up.railway.app` (used by SSR pages and Next.js `/api/*` rewrite proxy so HttpOnly cookies remain first-party!)
  - Leave `NEXT_PUBLIC_API_URL` empty to route browser calls through the first-party Next.js rewrite proxy, **or** set it to the API origin if you explicitly want direct cross-origin browser calls (requires matching `CORS_ORIGINS` on `apps/api`).

## 4. Clean-Checkout Verification Command Sequence

Before pushing deployment changes, verify from a clean checkout without stale `node_modules`:

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm -r --if-present lint
pnpm build:packages
pnpm -r --if-present typecheck
pnpm -r --if-present test
pnpm build:api
pnpm --filter @tokenpilot/web build
```

*(Note: if `corepack enable` is unavailable globally, run the equivalent steps with `corepack pnpm`.)*

## 5. Verification Checklist After Deploy

1. `GET https://<api>/api/health` returns `200` with `status: "ok"` and no secrets.
2. `GET https://<api>/api/ready` returns `200` with `status: "ready"` and `modelCount > 0`.
3. `GET https://<api>/api/pricing` returns snapshot `2026-12-v1`.
4. `https://<web>/` renders 3D hero (or fallback) and live illustrative savings card loaded from the API.
5. `https://<web>/analyze` calculates deterministic savings and redirects to `/report/<uuid>` (with DB) or `/report/preview` (without DB).
6. With `SUPABASE_*` and `RESEND_API_KEY` configured, saving a report emails a working 30-day access link and opens a sanitized `/share/<slug>` page.
