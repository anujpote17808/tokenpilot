# Build Log (`BUILD_LOG.md`)

> Honest record of actual work completed. Future days remain blank until real work and commits occur — **no hours, dates, or tasks are fabricated**.

## Day 1 — `2026-12-21`
- **Focus**: Discovery, planning, foundation, verified pricing research, full-stack implementation, E2E QA fixes, and Phase 2 monorepo separation.
- **Completed**:
  - Produced implementation plan, architecture, DB schema proposal, and design system.
  - Scaffolded Next.js 16.5.3 + React 19.3.1 + Tailwind CSS v4 + strict TypeScript project (`79aa416`, `8b81e6e`).
  - Investigated and fixed both critical E2E failures (`docs/QA_REPORT.md`):
    - Separated `getRateLimitSalt()` (ephemeral CSPRNG fallback for stateless preview/missing-key routes) from strict `getSessionSecret()` in production.
    - Guarded non-JSON `res.json()` parsing in `WorkloadAnalyzer` and `AIIntakePanel`.
    - Added `allowedDevOrigins: ["127.0.0.1"]` in `next.config.ts`.
  - Executed **Phase 2: Professional Frontend/Backend Separation** (`docs/MIGRATION_REPORT.md`):
    - Converted repository to a `pnpm` workspace (`pnpm-workspace.yaml`, `pnpm-lock.yaml`, `pnpm@10.12.1`).
    - Extracted shared packages: `packages/shared`, `packages/model-catalog`, `packages/cost-engine`, `packages/config`.
    - Built decoupled Fastify 5 API backend in `apps/api` with feature modules (`intake`, `reports`, `leads`, `alerts`, `pricing`, `health`), CORS, cookies, rate limiting, centralized error handling, request IDs, and 26 unit/integration tests.
    - Migrated Next.js frontend into `apps/web` organized by feature with centralized typed API client (`src/services/api-client.ts`), zero backend/secret dependencies, and Next.js `/api/*` rewrite proxy.
    - Fixed 8 React 19 ESLint hook/purity errors cleanly (`useSyncExternalStore`, `try/catch` outside JSX).
    - Verified full monorepo: `lint` (0 errors), `typecheck` (0 errors), `test` (**52/52 passed**), `build` (API + Web passed), `test:e2e` (**8/8 passed** against decoupled Fastify API + Next.js web on Chromium & Pixel 5).
    - Created `docs/API.md`, `docs/DATABASE.md`, `docs/SECURITY.md`, `docs/DEPLOYMENT.md`, `docs/MIGRATION_REPORT.md` and updated `README.md`, `ARCHITECTURE.md`, `TESTS.md`, `.env.example`, `.github/workflows/ci.yml`.
    - Fixed `TS2688: Cannot find type definition file for 'node'` in shared workspace packages by adding `@tokenpilot/config/typescript/library.json` (`"types": []`), switching `packages/shared`, `packages/model-catalog`, and `packages/cost-engine` to extend it, and allowing `esbuild` via `onlyBuiltDependencies` in `pnpm-workspace.yaml` (`22b20f8`).
    - Deployed decoupled production stack: backend `apps/api` to Railway (`https://tokenpilot-api-production.up.railway.app`, target port updated `4000 → 8080`) and frontend `apps/web` to Vercel (`https://tokenpilot-web.vercel.app`), aligned `CORS_ORIGINS` and `NEXT_PUBLIC_APP_URL`, and verified all 8 Playwright E2E tests pass against the live production URLs (4 Desktop Chrome + 4 Pixel 5).
    - Ran live Lighthouse mobile audits on `/` and `/analyze` and audited all assignment deliverables (`FINAL_SUBMISSION_AUDIT.md`).
- **Open / Next**: Provision `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, optional LLM API key, and `RESEND_API_KEY`/`RESEND_FROM_EMAIL` securely on Railway to enable live persistence, AI intake, and email delivery; capture genuine screenshots/demo video; conduct 3 genuine customer interviews.

## Day 2 — *(pending)*
- Completed: *(to be filled honestly on Day 2)*
- Blockers:
- Next:

## Day 3 — *(pending)*
- Completed: *(to be filled honestly on Day 3)*
- Blockers:
- Next:

## Day 4 — *(pending)*
- Completed: *(to be filled honestly on Day 4)*
- Blockers:
- Next:

## Day 5 — *(pending)*
- Completed: *(to be filled honestly on Day 5)*
- Blockers:
- Next:

## Day 6 — *(pending)*
- Completed: *(to be filled honestly on Day 6)*
- Blockers:
- Next:
