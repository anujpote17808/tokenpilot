# TokenPilot — AI API Cost Intelligence & Optimization SaaS

> **Credex Web Development Internship | Round 1 | 2026**
> Product company in the assignment: **Meterline** *(fictional)*.
> This is an **independent internship assignment project** and is **not** an existing Credex product.

TokenPilot helps software teams, founders, and engineers understand their LLM API spend, compare verified model prices across six provider categories, and uncover defensible monthly and annual savings — with **zero login required before results**.

---

## Live URL & Demo Artifacts

- **Deployed URL**: *Pending deployment — configure Vercel & Supabase environment variables (see Deployment section below).*
- **Demo Video**: *Pending recording after live deployment.*
- **Screenshots**: *To be added under `docs/screenshots/` after browser verification against deployed URL.*

---

## What Works Today

- **Public Landing Page (`/`)**: Selective lazy-loaded Three.js / React Three Fiber 3D hero visual (with static SVG fallback and `prefers-reduced-motion` support), provider overview, live-computed illustrative example clearly labeled as illustrative, security overview, and 5 FAQs.
- **Multi-Line Workload Analyzer (`/analyze`)**: Supports up to 15 concurrent workload lines across all 6 required provider categories, task types, quality tiers, repeated prefix %, 24-hour batch eligibility %, validation, and `localStorage` autosave across reloads.
- **Plain-English AI Intake (`POST /api/intake`)**: Configurable server-side LLM adapter (`openai` | `anthropic` | `gemini`), strict Zod validation, explicit `inferredFields` / `missingInformation` tagging, per-IP rate limit, 12s timeout, hard `$5.00/day` budget cap, and graceful fallback to manual entry on every error.
- **Deterministic Cost Engine (`src/lib/cost-engine/`)**: Pure TypeScript engine evaluating 6 ordered non-double-counting steps using official rates verified on `2026-12-21`.
- **Results Dashboard (`/report/[id]` & `/report/preview`)**: KPIs, Recharts bar visualizations, top 3 eligible alternatives with official pricing links, per-lever math, methodology/assumptions, `>$1,000/mo` Meterline committed-capacity callout, and `<$50/mo` honest notice with price-change alert signup.
- **Save Report & Email Delivery (`POST /api/reports/[id]/save`)**: Server-side validation, duplicate submission handling, hashed expiring 30-day access tokens (CSPRNG + SHA-256), Resend transactional email template, and isolated private lead storage.
- **Public Shareable Report (`/share/[slug]` + dynamic OG image)**: Strictly sanitized projection exposing zero emails, company names, roles, spend bands, or tokens, plus Twitter/X metadata and copy-link action.
- **Health Check (`GET /api/health`)**: Reports capability configuration status without leaking secrets.

---

## Installation & Local Setup

### Prerequisites
- Node.js 22+ (tested on Node `v24.21.0`)
- npm 10+ (tested on `11.19.0`)
- Optional for persistence/email/AI intake: Supabase project, Resend account, and one LLM API key.

```bash
git clone <your-repo-url> tokenpilot
cd tokenpilot
npm ci
cp .env.example .env.local
npm run dev
```

Visit `http://localhost:3000`.

### Database Migration (Supabase PostgreSQL)
Execute [`supabase/migrations/0001_initial_schema.sql`](./supabase/migrations/0001_initial_schema.sql) in the Supabase SQL Editor (or via `supabase db push`).
All tables enable Row Level Security (RLS) with deny-all defaults for `anon`/`authenticated`; server routes use `SUPABASE_SERVICE_ROLE_KEY` exclusively on the server.

---

## Environment Variables

Copy `.env.example` to `.env.local` (never commit real secrets):

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public | Base URL for share links, metadataBase, OG images, and email links |
| `SUPABASE_URL` | Server | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | Privileged key for RLS-safe backend operations (**never** expose to client) |
| `APP_SESSION_SECRET` | Server | Random 32-byte hex secret (`openssl rand -hex 32`) |
| `IP_HASH_SALT` | Server | Daily IP hashing salt for rate limiting |
| `AI_PROVIDER` | Server | `openai` \| `anthropic` \| `gemini` |
| `AI_MODEL` | Server | Optional override for the extraction model |
| `AI_DAILY_BUDGET_USD` | Server | Hard cap enforced server-side (default `5.00`) |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` | Server | Provider key matching `AI_PROVIDER` |
| `RESEND_API_KEY` | Server | Transactional email delivery for saved reports |
| `RESEND_FROM_EMAIL` | Server | Verified Resend sender identity |

---

## Commands

```bash
npm run dev         # Start local dev server
npm run lint        # ESLint
npm run typecheck   # TypeScript strict check
npm run test        # Vitest unit, integration, security & component suite (34 tests)
npm run test:e2e    # Playwright E2E suite (requires running build + Chromium browser)
npm run build       # Production Next.js build
```

---

## Deployment Steps (Vercel + Supabase)

1. Provision a Supabase project and run `supabase/migrations/0001_initial_schema.sql`.
2. Verify a sender domain in Resend (optional for email delivery).
3. Push this repository to GitHub (after reviewing commits) and verify `.github/workflows/ci.yml` passes on `main`.
4. Import the repository into Vercel, configure all server environment variables from `.env.example`, and set `NEXT_PUBLIC_APP_URL` to the production URL.
5. Deploy and verify `GET /api/health`, `/analyze`, `/report/[id]`, `/share/[slug]`, and dynamic `/share/[slug]/opengraph-image`.

---

## Five Meaningful Architectural & Product Trade-offs

1. **Deterministic engine vs. LLM-generated recommendations**: Using pure TypeScript for pricing math guarantees reproducibility, zero hallucinations, and instant sub-millisecond calculation — at the cost of requiring manual catalog updates when providers change rates.
2. **Conservative non-stacking defaults for caching & batching**: Only Anthropic explicitly confirms stacking prompt caching with 50% Batch API discounts. Modeling OpenAI, Google, Mistral, and Together AI *without* stacking avoids inflated savings promises even if real-world bills come in slightly lower.
3. **Anonymous sessions + expiring hashed tokens vs. mandatory accounts**: Dropping sign-up friction maximizes analyzer completion for cold visitors, while still enabling secure report ownership via HttpOnly cookies and SHA-256-hashed 30-day email access tokens.
4. **Excluding Groq self-serve Llama models instead of estimating rates**: Groq's Llama 3.1/3.3 tiers moved to Enterprise Contact Sales, so we selected **Together AI** as our verified hosted open-weight provider rather than guessing unpublished prices.
5. **Selective lazy-loaded 3D vs. full-canvas immersion**: Restricting React Three Fiber strictly to a low-poly hero scene (with automatic SVG fallback and zero 3D inside `/analyze` or `/report/[id]`) protects mobile performance and data readability.
