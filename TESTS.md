# Automated Tests (`TESTS.md`)

**Verified Execution Date**: `2026-12-21`
**Automated Unit / Integration / Component Result**: **34 passed / 0 failed** (4 test files, `1.03s` via Vitest `v5.1.2`).
**Playwright E2E Suite**: Written (`e2e/tokenpilot.spec.ts`), pending browser installation/execution against live server (`npm run test:e2e`).

## Execution Commands

```bash
npm run lint        # ESLint
npm run typecheck   # tsc --noEmit (strict mode)
npm run test        # Vitest unit, integration, security & component suite
npm run test:e2e    # Playwright E2E suite (desktop + mobile Chrome)
npm run build       # Production Next.js build verification
```

---

## Test Inventory (34 Executed Vitest + 3 Playwright E2E)

### 1. `tests/unit/cost-engine.test.ts` (12 tests — PASSED)
1. Calculates exact input, output, and combined monthly costs.
2. Enforces zero double-counting invariant (`baseline - sum(levers) === optimized`).
3. Enforces task-specific model eligibility for `must_stay_frontier` and disables routing.
4. Allows lower-tier models for `cheapest_that_works` and caps alternatives at 3.
5. Prevents stacking caching + batch discounts on non-stacking providers (OpenAI).
6. Stacks caching + 50% batch multiplier for Anthropic where officially documented.
7. Skips batch savings for providers without a 24h Batch API SKU (DeepSeek).
8. Applies Meterline 20% committed-capacity discount strictly on post-lever spend.
9. Handles zero-usage edge cases gracefully without `NaN`.
10. Sets `committed_capacity` callout when monthly savings exceed `$1,000`.
11. Never silently increases spend when user starts on a smaller model than requested tier.
12. Confirms all 6 required provider categories have HTTPS source URLs and ISO verification dates.

### 2. `tests/unit/ai-intake.test.ts` (7 tests — PASSED)
13. Parses valid structured JSON including markdown-fence stripping.
14. Rejects malformed JSON with `INVALID_JSON`.
15. Rejects schema mismatch / missing required fields with `SCHEMA_MISMATCH`.
16. Substitutes unknown `modelId` safely and marks `inferredFields` + `missingInformation`.
17. Throws `MISSING_API_KEY` (HTTP 503) when no server key is configured.
18. Propagates provider timeouts gracefully with `PROVIDER_TIMEOUT` (HTTP 504).
19. Enforces server-side daily budget cap and rejects once exhausted (`BUDGET_EXHAUSTED`, HTTP 429).

### 3. `tests/integration/api-security.test.ts` (10 tests — PASSED)
20. `GET /api/health` returns capability statuses without exposing secret values.
21. Generates CSPRNG tokens, SHA-256 hashes, and constant-time equality checks.
22. Sanitizes emails and URLs out of public workload labels (`sanitizePublicLabel`).
23. Rejects invalid emails in `saveReportRequestSchema` and `priceAlertRequestSchema`.
24. Enforces per-IP rate limiting inside the configured window.
25. Rejects invalid UUID on `GET /api/reports/[id]` (`400`).
26. Rejects `POST /api/reports/[id]/save` cleanly with `503 DATABASE_NOT_CONFIGURED` when DB is absent.
27. Rejects short descriptions (`<15` chars) on `POST /api/intake` (`400`).
28. Returns honest `persisted: false` deterministic report on `POST /api/reports` when Supabase is absent, with sanitized labels.
29. Rejects negative monthly requests on `POST /api/reports` (`400`).

### 4. `tests/component/analyzer.test.tsx` (5 tests — PASSED)
30. Adds and removes workload lines and persists changes to `localStorage`.
31. Restores saved workloads from `localStorage` on reload.
32. Validates negative monthly requests before submitting.
33. Copies share link URL to clipboard and updates button confirmation.
34. Renders `ReportDashboard` KPIs, top 3 alternatives, and Meterline committed-capacity callout.

### 5. `e2e/tokenpilot.spec.ts` (3 Playwright E2E specs — not yet executed)
- Navigates `/` → `/analyze` → loads illustrative example → calculates deterministic report.
- Verifies AI intake `503` failure falls back cleanly while manual entry stays enabled.
- Verifies `/api/health` returns `ok` without secrets.
