# TokenPilot Deployment Guide

Frontend (`apps/web`) and backend (`apps/api`) are independently deployable while sharing `@tokenpilot/shared`, `@tokenpilot/model-catalog`, and `@tokenpilot/cost-engine` inside this pnpm workspace.

## 1. Database — Supabase PostgreSQL

1. Create a Supabase project.
2. Run [`supabase/migrations/0001_initial_schema.sql`](../supabase/migrations/0001_initial_schema.sql) in the SQL Editor (or via `supabase db push`).
3. Confirm RLS is enabled on all 8 tables and `anon`/`authenticated` have zero write access.
4. Save `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` exclusively for the backend (`apps/api`).

## 2. Backend — Render (or Railway / Fly.io / Node host)

- **Root directory**: repository root (required for pnpm workspace packages) OR Docker build targeting `apps/api`.
- **Build command**:
  ```bash
  corepack enable && pnpm install --frozen-lockfile && pnpm build:api
  ```
- **Start command**:
  ```bash
  node apps/api/dist/server.js
  ```
- **Health check path**: `/api/health` (liveness) and `/api/ready` (readiness).
- **Required/optional environment variables**:
  - `NODE_ENV=production`
  - `API_PORT=4000` (or provider-injected `PORT`)
  - `API_HOST=0.0.0.0`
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
- **Build Command**: `cd ../.. && pnpm build:web` (Vercel supports monorepos automatically when Root Directory is `apps/web`)
- **Environment variables**:
  - `NEXT_PUBLIC_APP_URL=https://your-web-domain.vercel.app`
  - `INTERNAL_API_URL=https://your-api-domain.onrender.com` (used by SSR pages and Next.js `/api/*` rewrite proxy so HttpOnly cookies remain first-party!)
  - Leave `NEXT_PUBLIC_API_URL` empty to route browser calls through the first-party Next.js rewrite proxy, **or** set it to the API origin if you explicitly want direct cross-origin browser calls (requires matching `CORS_ORIGINS` on `apps/api`).

## 4. Verification Checklist After Deploy

1. `GET https://<api>/api/health` returns `200` with `status: "ok"` and no secrets.
2. `GET https://<api>/api/ready` returns `200` with `status: "ready"` and `modelCount > 0`.
3. `GET https://<api>/api/pricing` returns snapshot `2026-12-v1`.
4. `https://<web>/` renders 3D hero (or fallback) and live illustrative savings card loaded from the API.
5. `https://<web>/analyze` calculates deterministic savings and redirects to `/report/<uuid>` (with DB) or `/report/preview` (without DB).
6. With `SUPABASE_*` and `RESEND_API_KEY` configured, saving a report emails a working 30-day access link and opens a sanitized `/share/<slug>` page.
