# Automated Tests (`TESTS.md`)

**Verified Execution Date**: `2026-12-21` (Post Phase 2 monorepo migration)
**Unit / Component / API Integration Result**: **52 passed / 0 failed** (6 test files via Vitest `v5.1.2`)
**Playwright E2E Result**: **8 passed / 0 failed** (4 desktop Chromium + 4 mobile Chrome Pixel 5 against decoupled `apps/api` + `apps/web`)

## Execution Commands

```bash
pnpm lint           # ESLint across all workspace projects
pnpm typecheck      # Strict TypeScript check across all workspace projects
pnpm test           # Full Vitest suite (52 tests)
pnpm test:packages  # Model catalog + cost engine unit tests (16 tests)
pnpm test:api       # Fastify API unit & integration tests (26 tests)
pnpm test:web       # Web component & API client tests (10 tests)
pnpm build          # Production build for packages, API, and Next.js frontend
pnpm test:e2e       # Playwright E2E suite (8 tests across Chromium & Pixel 5)
```

---

## Test Inventory

### 1. `packages/model-catalog/tests/catalog.test.ts` (4 tests — PASSED)
- Snapshot tag and ISO verification date format
- All 6 provider categories with unique `(provider, modelId)` pairs
- Model lookup and valid default model per provider
- Non-negative rates and HTTPS official source URLs

### 2. `packages/cost-engine/tests/cost-engine.test.ts` (12 tests — PASSED)
- Exact input, output, and combined monthly costs
- Zero double-counting invariant (`baseline - sum(levers) === optimized`)
- `must_stay_frontier` eligibility and disabled request routing
- `cheapest_that_works` lower-tier eligibility and max 3 alternatives
- Non-stacking providers (OpenAI) vs. officially stackable providers (Anthropic)
- Skipping batch discounts when unavailable (DeepSeek)
- Meterline 20% committed-capacity discount applied strictly post-lever
- Zero-usage edge cases without `NaN`
- `committed_capacity` callout when monthly savings > `$1,000`
- Never silently increasing spend when starting on a smaller model
- All 6 provider categories with verified HTTPS source URLs

### 3. `apps/api/tests/ai-intake.test.ts` (7 tests — PASSED)
- Valid structured JSON parsing including markdown-fence stripping
- Malformed JSON rejection (`INVALID_JSON`)
- Schema mismatch rejection (`SCHEMA_MISMATCH`)
- Safe substitution and flagging for unknown `modelId`
- Missing server API key (`503 MISSING_API_KEY`)
- Timeout propagation (`504 PROVIDER_TIMEOUT`)
- Server-side daily budget cap enforcement (`429 BUDGET_EXHAUSTED`)

### 4. `apps/api/tests/api-integration.test.ts` (19 tests — PASSED)
- `GET /api/health` and `GET /api/ready` with security headers, request IDs, and zero secret leakage
- `GET /api/pricing` returning snapshot `2026-12-v1` and all 6 providers
- `404 NOT_FOUND` JSON response with `requestId` for unknown routes
- CSPRNG token generation, SHA-256 hashing, and constant-time equality
- Public label email/URL sanitization
- Save-report & price-alert email schema validation
- Per-IP rate limiting (unit + HTTP `429` with `Retry-After` on `/api/intake`)
- Short description validation on `POST /api/intake` (`400`)
- Production `503 MISSING_API_KEY` JSON when AI key and session secret are unset
- Honest `persisted: false` deterministic report on `POST /api/reports` with no double-counting & sanitized labels
- Production stateless preview report when `APP_SESSION_SECRET` and Supabase are unset
- Negative monthly requests validation (`400`)
- Invalid UUID on `GET /api/reports/:id` (`400`) and invalid slug on `GET /api/share/:slug` (`400`)
- Unauthorized cross-user access (`403 UNAUTHORIZED`) and expired access token (`410 TOKEN_EXPIRED`)
- Sanitized public report via `GET /api/share/:slug` (no email, company, session hash) + `404` when missing
- Duplicate lead saves and graceful email delivery failure (`EMAIL_DELIVERY_FAILED`)
- `503 DATABASE_NOT_CONFIGURED` on `/api/reports/:id/save` and `/api/alerts`
- Strict CORS origin allowlisting

### 5. `apps/web/tests/analyzer.test.tsx` (7 tests — PASSED)
- Add/remove workload lines with `localStorage` autosave
- Restore saved workloads from `localStorage` on reload
- Validate negative monthly requests before submitting
- Copy share link URL and update confirmation
- Render `ReportDashboard` KPIs, top 3 alternatives, and committed-capacity callout
- Display `"AI intake not configured"` on `503 MISSING_API_KEY` without disabling calculation
- Handle non-JSON `500` responses gracefully in both AI intake and report calculation

### 6. `apps/web/tests/api-client.test.ts` (3 tests — PASSED)
- Environment-based backend URL resolution
- Safe `GET` retry on transient `503`
- Typed `ApiClientError` without retrying `POST`

### 7. `apps/web/e2e/tokenpilot.spec.ts` (8 tests — 4 Chromium + 4 Mobile Chrome — PASSED)
- Landing → Analyzer → Load illustrative example → Calculate via Fastify API → `/report/preview`
- Mocked AI intake `503 MISSING_API_KEY` fallback without blocking manual entry
- `/api/health` exposes no secrets and identifies `tokenpilot-api`
- Unmocked `/api/intake` returns `503 MISSING_API_KEY`, renders `"AI intake not configured"`, and allows genuine deterministic calculation
