# Phase 2 Migration Report — Frontend/Backend Separation

Date: 2026-12-21  
Baseline commit: `8b81e6e` (plus Phase 1 E2E QA fixes now documented in `docs/QA_REPORT.md`)  
Package manager: `pnpm@10.12.1` (single `pnpm-lock.yaml`, zero conflicting lockfiles)

## 1. Old Structure (Monolithic Next.js App)

- Single Next.js 16 project at repo root containing UI (`src/app`, `src/components`), API Route Handlers (`src/app/api/*`), database repositories (`src/lib/db/*`), AI intake (`src/lib/ai/*`), Resend email (`src/lib/email/*`), security (`src/lib/security/*`), model catalog (`src/lib/catalog/*`), cost engine (`src/lib/cost-engine/*`), and Zod schemas (`src/lib/schemas/*`).
- Single `package.json`, `package-lock.json`, and `tsconfig.json`.

## 2. New Structure (pnpm Workspace Monorepo)

```text
tokenpilot/
├── apps/
│   ├── web/              # Next.js 16 App Router frontend (feature-organized + typed API client)
│   └── api/              # Fastify 5 REST API backend (modular services + plugins + middleware)
├── packages/
│   ├── shared/           # Zod schemas, API request/response types, domain types, error codes
│   ├── model-catalog/    # Official 18-model pricing snapshot (2026-12-v1) & lookup helpers
│   ├── cost-engine/      # Pure deterministic 6-step cost engine (zero React/DB/AI deps)
│   └── config/           # Shared TypeScript & ESLint configs
├── supabase/             # migrations/, seed/, config.toml
├── docs/                 # API.md, DATABASE.md, SECURITY.md, DEPLOYMENT.md, QA_REPORT.md, MIGRATION_REPORT.md
└── .github/workflows/ci.yml
```

All assignment-required documents remain at the repository root (`README.md`, `ARCHITECTURE.md`, `BUILD_LOG.md`, `RETRO.md`, `TESTS.md`, `PRICING_SOURCES.md`, `MODEL_TIERS.md`, `PROMPTS.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `CUSTOMER_CONVERSATIONS.md`, `LANDING_COPY.md`, `METRICS.md`).

## 3. Files Moved & Mapped

| Old Location | New Location |
| --- | --- |
| `src/lib/schemas/workload.ts`, `src/lib/cost-engine/types.ts` | `packages/shared/src/` |
| `src/lib/catalog/{index,models}.ts` | `packages/model-catalog/src/` |
| `src/lib/cost-engine/engine.ts` | `packages/cost-engine/src/engine.ts` |
| `src/app/api/*` | `apps/api/src/modules/{health,pricing,intake,reports,leads,alerts}/routes.ts` |
| `src/lib/ai/intake.ts` | `apps/api/src/services/ai-intake.ts` |
| `src/lib/email/resend.ts` | `apps/api/src/services/email.ts` |
| `src/lib/db/supabase.ts`, `src/lib/db/reports.ts` | `apps/api/src/database/{supabase.ts,reports.repository.ts}` |
| `src/lib/security/{tokens,rate-limit}.ts` | `apps/api/src/{utils/tokens.ts,middleware/rate-limit.ts}` |
| `src/components/{landing,analyzer,report,share}/*` | `apps/web/src/features/{landing,analyzer,report,share}/*` |
| `src/components/{layout,ui}/*` | `apps/web/src/components/{layout,ui}/*` |
| `src/app/{page,layout,analyze,report,share}` | `apps/web/src/app/*` |
| `src/app/globals.css` | `apps/web/src/styles/globals.css` |
| `tests/unit/cost-engine.test.ts` | `packages/cost-engine/tests/cost-engine.test.ts` |
| `tests/unit/ai-intake.test.ts` | `apps/api/tests/ai-intake.test.ts` |
| `tests/integration/api-security.test.ts` | `apps/api/tests/api-integration.test.ts` (expanded to 19 tests) |
| `tests/component/analyzer.test.tsx` | `apps/web/tests/analyzer.test.tsx` |
| `e2e/tokenpilot.spec.ts` | `apps/web/e2e/tokenpilot.spec.ts` |
| `QA_REPORT.md` | `docs/QA_REPORT.md` |

Legacy root `src/`, `tests/`, `e2e/`, `package-lock.json`, and root Next/Vitest/Playwright configs were removed after all new workspace tests and builds passed.

## 4. Key Architecture Decisions

1. **Single authoritative cost engine**: `@tokenpilot/cost-engine` is imported **only** by `apps/api`. `apps/web` has zero dependency on `@tokenpilot/cost-engine`, `@supabase/supabase-js`, `resend`, or any LLM SDK. Even the landing page's illustrative scenario fetches live output from `POST /api/reports` via `IllustrativePreviewCard`.
2. **Centralized typed API client**: `apps/web/src/services/api-client.ts` wraps all backend calls with shared types from `@tokenpilot/shared`, timeouts, safe `GET`-only retries on transient 502/503/504, and typed `ApiClientError`.
3. **First-party cookie preservation**: `apps/web/next.config.ts` rewrites `/api/*` to `INTERNAL_API_URL` (default `http://127.0.0.1:4000`), keeping `HttpOnly` `tp_owner_session` cookies first-party in both local dev and Vercel+Render deployments (while still allowing explicit `NEXT_PUBLIC_API_URL` + CORS when desired).
4. **React 19 ESLint compliance**: Replaced synchronous `setState`-in-effect patterns with `useSyncExternalStore`, moved JSX outside `try/catch` in Server Components, and replaced `Date.now()`/`Math.random()` inside render paths with a ref counter.
5. **Vitest v5 + jest-dom typing**: Added `apps/web/tests/vitest-jest-dom.d.ts` augmenting Vitest v5's `Matchers` interface so strict `tsc --noEmit` checks component tests cleanly.

## 5. Verification Results (All Executed After Migration)

| Command | Result |
| --- | --- |
| `corepack pnpm install` | Passed — resolved 7 workspace projects, generated `pnpm-lock.yaml` |
| `corepack pnpm -r --if-present lint` | Passed — 0 errors, 0 warnings across all 6 projects |
| `corepack pnpm -r --if-present typecheck` | Passed — 0 errors across all 6 projects |
| `corepack pnpm -r --if-present test` | Passed — **52/52 tests** (`model-catalog`: 4, `cost-engine`: 12, `apps/web`: 10, `apps/api`: 26) |
| `corepack pnpm --filter @tokenpilot/api build` | Passed — compiled `apps/api/dist/server.js` |
| `corepack pnpm --filter @tokenpilot/web build` | Passed — Next.js 16.5.3 Turbopack build (zero `/api/*` routes in Next.js) |
| `corepack pnpm --filter @tokenpilot/web test:e2e` | Passed — **8/8 Playwright tests** (4 Chromium + 4 Pixel 5) against real decoupled Fastify API (`:4000`) + Next.js web (`:3000`) |

## 6. Secret & Bundle Audit

- Verified `apps/web/src/` contains zero imports of `@supabase/supabase-js`, `resend`, or `@tokenpilot/cost-engine`.
- Verified `process.env.` in `apps/web/src/` only references `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_API_URL`, and server-only `INTERNAL_API_URL`.
- Verified `apps/web/.next/static/` contains no secret values or keys (only static user-facing setup hint strings naming env vars in `SaveReportPanel`).

## 7. Remaining Known Limitations

- **External services not provisioned in local test env**: Supabase, Resend, and LLM API keys are unset locally; live DB persistence, email dispatch, and real LLM calls have not been exercised end-to-end against cloud accounts (only mocked/unit/integration tested and verified for graceful `503`/`preview` fallback).
- **`pnpm` binary path on this machine**: `/usr/local/bin` is not writable for `corepack enable pnpm`, so commands on this host were run via `corepack pnpm ...` (standard `pnpm ...` works once `pnpm` is installed on `PATH`, as in CI).
- **Root `package.json` shell calls**: Running `pnpm build:packages` delegates to `pnpm`, which requires `pnpm` on `PATH` (in CI via `pnpm/action-setup` or after user installs/enables `pnpm`).
- **Ephemeral rate-limit salt warning**: When neither `IP_HASH_SALT` nor `APP_SESSION_SECRET` is set in production, `apps/api` logs a one-time warning and uses a per-process CSPRNG salt.
- **Not deployed or pushed**: No Git push or cloud deployment was performed.
- **Production readiness**: A green build and passing tests do not replace configuring real production secrets, running live Supabase migrations, verifying CORS origins, enabling monitoring/alerts, and testing real email delivery before launch.
