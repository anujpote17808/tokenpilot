# TokenPilot — System Architecture

## 1. Monorepo Architecture Diagram

```mermaid
flowchart LR
  Browser["Browser (Desktop & Mobile)"]
  Web["apps/web\nNext.js 16 Frontend\n(App Router + React 19 + R3F + Recharts)"]
  Api["apps/api\nFastify 5 REST API\n(Validation + Rate Limit + Auth + CORS)"]
  Engine["packages/cost-engine\nPure Deterministic TS Engine"]
  Catalog["packages/model-catalog\n18 Sourced Models (2026-12-v1)"]
  Shared["packages/shared\nZod Schemas + Types + Error Codes"]
  Supa[("Supabase PostgreSQL\n(RLS Deny-All Default)")]
  LLM["Configurable LLM Provider\n(OpenAI / Anthropic / Gemini)"]
  Resend["Resend\nTransactional Email"]

  Browser -->|"HTTPS / First-party proxy"| Web
  Web -->|"Centralized Typed API Client"| Api
  Api --> Engine
  Engine --> Catalog
  Web -.->|"Types & Zod schemas only"| Shared
  Web -.->|"Display metadata only"| Catalog
  Api -.->|"Contracts & validation"| Shared
  Api -->|"Service-role + RPCs"| Supa
  Api -->|"12s timeout + $5/day cap"| LLM
  Api -->|"30-day access link email"| Resend
```

---

## 2. Physical Separation of Concerns

| Workspace | Package | Responsibility |
| --- | --- | --- |
| `apps/web` | `@tokenpilot/web` | Presentation layer only (Next.js App Router, Tailwind v4, Framer Motion, lazy R3F 3D hero, Recharts, centralized API client). **No** DB, email, LLM SDK, or independent savings math. |
| `apps/api` | `@tokenpilot/api` | Fastify 5 backend owning business operations, validation, rate limiting, session/token hashing, CORS, AI intake, report persistence, leads, alerts, pricing, and health/readiness endpoints. |
| `packages/shared` | `@tokenpilot/shared` | Single source of truth for Zod schemas, API request/response contracts, domain types, constants, and error codes. |
| `packages/model-catalog` | `@tokenpilot/model-catalog` | Official published pricing snapshot (`2026-12-v1`), caching/batch stacking rules, task tiers, and HTTPS source URLs. |
| `packages/cost-engine` | `@tokenpilot/cost-engine` | Pure TypeScript 6-step non-double-counting engine with zero React, DB, or AI dependencies. |
| `packages/config` | `@tokenpilot/config` | Shared TypeScript (`base`, `node`, `nextjs`) and ESLint configurations. |

---

## 3. Data Flow & Security Boundaries

1. **Anonymous Cost Calculation**: `apps/web` submits validated workload lines via `apiClient.createReport()` → `POST /api/reports` on `apps/api`. `apps/api` validates with Zod (`max 15 lines`, `max 64 KB`), scrubs accidental emails/URLs from labels, runs `@tokenpilot/cost-engine`, and returns `{ persisted: true, id, publicSlug, calculation }` (setting `HttpOnly` `tp_owner_session` cookie) or honest `{ persisted: false, id: "preview", calculation, notice }` when Supabase is not configured.
2. **Public vs. Private Isolation**: Private lead data (`email_leads`), hashed expiring tokens (`report_access_tokens`), and alert preferences (`price_alert_subscriptions`) stay isolated from `GET /api/share/:slug`, which reads strictly allowlisted columns where `is_public = true`.
3. **LLM Endpoint Security**: `POST /api/intake` enforces a `16 KB` body limit, `2,000`-char cap, `10 req / 10 min` per-IP rate limit (daily-salted SHA-256 IP hash), atomic Postgres budget reservation capped at `$5.00/day`, `12s` timeout, and strict Zod output validation.
4. **Centralized Communication**: All frontend-to-backend requests flow through `apps/web/src/services/api-client.ts` with typed requests/responses, timeouts, safe `GET` retries, and `ApiClientError` handling. In local/proxied setups, Next.js rewrites `/api/*` to `INTERNAL_API_URL` so `HttpOnly` cookies stay first-party.

---

## 4. Detailed Documentation

- API reference: [`docs/API.md`](./docs/API.md)
- Database schema & RPCs: [`docs/DATABASE.md`](./docs/DATABASE.md)
- Security architecture: [`docs/SECURITY.md`](./docs/SECURITY.md)
- Deployment guide (Vercel + Render + Supabase): [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md)
- Phase 1 QA report: [`docs/QA_REPORT.md`](./docs/QA_REPORT.md)
- Phase 2 migration report: [`docs/MIGRATION_REPORT.md`](./docs/MIGRATION_REPORT.md)

---

## 5. Scalability Plan: 10,000 Reports / Day

- **Compute**: `apps/web` scales independently on Vercel Edge/Fluid Compute; stateless `apps/api` scales horizontally on Render/Fly/Kubernetes with `/api/health` and `/api/ready` probes.
- **Database**: `10,000` reports/day ≈ `300,000` rows/month (~150–300 MB/month). Existing indexes on `public_slug`, `owner_session_hash`, `created_at DESC`, and `(report_id, line_order)` cover read/write patterns.
- **Rate Limiting & Caching**: Above `~50 req/s`, swap Postgres `check_rate_limit` upserts to Redis sliding windows; cache `/api/pricing` (already `max-age=300`) and public `/share/[slug]` pages behind CDN tags.
- **Cost Controls**: Deterministic math runs in `< 5 ms` CPU with zero LLM calls on the hot path; AI intake remains capped at `$5.00/day` server-side.
