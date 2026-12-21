# TokenPilot — AI API Cost Intelligence & Optimization SaaS

> **Credex Web Development Internship | Round 1 | 2026**
> Product company in the assignment: **Meterline** *(fictional)*.
> This is an **independent internship assignment project** and is **not** an existing Credex product.

TokenPilot helps software teams, founders, and engineers understand their LLM API spend, compare verified model prices across six provider categories, and uncover defensible monthly and annual savings — with **zero login required before results**.

---

## Monorepo Architecture

TokenPilot is structured as a **pnpm workspace** with physically separated frontend, backend, and shared domain packages:

```text
tokenpilot/
├── apps/
│   ├── web/              # Next.js 16 App Router frontend (Vercel)
│   └── api/              # Fastify 5 REST API backend (Render / Node host)
├── packages/
│   ├── shared/           # Shared Zod schemas, API contracts, types, error codes
│   ├── model-catalog/    # Verified pricing snapshot (2026-12-v1, 18 models)
│   ├── cost-engine/      # Pure deterministic 6-step TypeScript cost engine
│   └── config/           # Shared TypeScript & ESLint configs
├── supabase/             # PostgreSQL migrations, seed notes, config.toml
└── docs/                 # API, Database, Security, Deployment, QA & Migration docs
```

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) and [`docs/`](./docs/) for full technical details.

---

## What Works Today

- **Public Landing Page (`/`)**: Lazy-loaded Three.js / React Three Fiber 3D hero visual (with static SVG fallback and `prefers-reduced-motion` support), provider overview, live illustrative example fetched directly from `apps/api`, security overview, and FAQs.
- **Multi-Line Workload Analyzer (`/analyze`)**: Up to 15 concurrent workload lines across all 6 provider categories, task types, quality tiers, repeated prefix %, 24-hour batch eligibility %, validation, and `localStorage` autosave.
- **Plain-English AI Intake (`POST /api/intake`)**: Server-side LLM adapter (`openai` | `anthropic` | `gemini`), strict Zod validation, `inferredFields` / `missingInformation` tagging, per-IP rate limit, 12s timeout, `$5.00/day` hard budget cap, and graceful fallback (`503 MISSING_API_KEY` → `"AI intake not configured"`) without blocking manual entry.
- **Deterministic Cost Engine (`packages/cost-engine`)**: Pure TypeScript 6-step non-double-counting engine using official rates verified on `2026-12-21`. Single authoritative implementation invoked exclusively by `apps/api`.
- **Results Dashboard (`/report/[id]` & `/report/preview`)**: KPIs, Recharts bar charts, top 3 eligible alternatives with official pricing links, per-lever math, methodology/assumptions, `>$1,000/mo` Meterline committed-capacity callout, and `<$50/mo` honest notice with price-change alerts.
- **Save Report & Email Delivery (`POST /api/reports/:id/save`)**: Duplicate handling, 30-day CSPRNG access tokens (SHA-256 hash stored only), Resend email delivery, and isolated private lead storage.
- **Public Shareable Report (`/share/[slug]` + dynamic OG image)**: Strictly sanitized projection exposing zero emails, company names, roles, spend bands, or tokens.
- **Health, Readiness & Pricing Endpoints**: `GET /api/health`, `GET /api/ready`, `GET /api/pricing`.

---

## Local Setup

### Prerequisites
- Node.js 20+ (tested on Node `v24.21.0`)
- pnpm 10+ (via `corepack enable` or `corepack pnpm`)
- Optional: Supabase project, Resend account, and one LLM API key.

```bash
git clone <your-repo-url> tokenpilot
cd tokenpilot
pnpm install
cp .env.example .env.local
pnpm dev        # Runs apps/api (:4000) and apps/web (:3000) in parallel
```

Run services independently:
```bash
pnpm dev:api    # Fastify API only on http://127.0.0.1:4000
pnpm dev:web    # Next.js frontend only on http://127.0.0.1:3000
```

### Database Migration (Supabase PostgreSQL)
Execute [`supabase/migrations/0001_initial_schema.sql`](./supabase/migrations/0001_initial_schema.sql) in the Supabase SQL Editor (or via `supabase db push`). See [`docs/DATABASE.md`](./docs/DATABASE.md).

---

## Commands

```bash
pnpm install        # Install all workspace packages
pnpm dev            # Start API (:4000) and Web (:3000) concurrently
pnpm dev:web        # Start Next.js frontend only
pnpm dev:api        # Start Fastify backend only
pnpm lint           # ESLint across all packages and apps
pnpm typecheck      # Strict TypeScript check across all packages and apps
pnpm test           # Vitest across packages, API integration, and web (52 tests)
pnpm test:packages  # Model catalog + cost engine unit tests
pnpm test:api       # Fastify API unit & integration tests
pnpm test:web       # Web component & API client tests
pnpm build          # Build shared packages, API, and Next.js frontend
pnpm test:e2e       # Playwright E2E against decoupled API + Web (8 tests)
```

---

## Live Deployments

- **Frontend (Vercel):** https://tokenpilot-web.vercel.app
- **Backend API (Railway):** https://tokenpilot-api-production.up.railway.app (`/api/health`, `/api/ready`, `/api/pricing`)
- **GitHub:** https://github.com/anujpote17808/tokenpilot
- **Demo Video / Screenshots:** *(Pending genuine recording & screenshots — add link here after recording.)*

> Note: Production persistence (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`), live AI intake, and transactional email (`RESEND_API_KEY`) require setting those secrets in Railway. Without them, the live site gracefully runs in deterministic preview mode and reports `503 MISSING_API_KEY` on `/api/intake`.

## Deployment

- **Frontend**: Vercel — Root Directory: `apps/web` (`cd ../.. && pnpm build:web`)
- **Backend**: Railway (Node host) — Root Directory: repo root, build `corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm build:api`, start `node apps/api/dist/server.js`, healthcheck `/api/health`, target port `8080`
- **Database**: Supabase PostgreSQL (`supabase/migrations/0001_initial_schema.sql`)

Full environment variables, CORS, and health-check steps: [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) and [`PRODUCTION_DEPLOYMENT_REPORT.md`](./PRODUCTION_DEPLOYMENT_REPORT.md).

---

## Five Meaningful Architectural & Product Trade-offs

1. **Physical frontend/backend monorepo separation vs. single Next.js app**: Running Fastify as an independent service enforces a hard security boundary (zero DB/email/LLM imports in `apps/web`), allows independent scaling/deployment, and gives clean API contracts via `@tokenpilot/shared`.
2. **Deterministic engine vs. LLM-generated recommendations**: Pure TypeScript in `packages/cost-engine` guarantees reproducibility, zero hallucinations, and sub-5ms math — at the cost of updating the catalog when provider rates change.
3. **Conservative non-stacking defaults for caching & batching**: Only Anthropic explicitly confirms stacking prompt caching with 50% Batch API discounts; other providers are modeled conservatively without stacking.
4. **Anonymous sessions + expiring hashed tokens vs. mandatory accounts**: Zero sign-up friction maximizes completion while preserving ownership and privacy via HttpOnly cookies and SHA-256-hashed 30-day tokens.
5. **Selective lazy-loaded 3D vs. full-canvas immersion**: Keeping React Three Fiber strictly on the landing hero protects mobile performance and data readability inside the analyzer and report views.
