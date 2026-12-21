# QA Report — TokenPilot E2E Failure Investigation & Fix

Date: 2026-12-21  
Project: `/Users/anujpote178/.gemini/antigravity/scratch/tokenpilot`

## 1. Original Failure

The previous Playwright execution reported **4 failures and 2 passes** across desktop (`chromium`) and mobile (`mobile-chrome` / Pixel 5):

1. **`navigates from landing page to analyzer and calculates deterministic savings`** (Chromium + Mobile Chrome)
   - Expected URL matching `/\/report\/(preview|[0-9a-f-]{36})/`.
   - Actual URL remained `http://127.0.0.1:3000/analyze`.
   - Prior dev-mode failure snapshots showed `Workload lines (1/15)` and `$1,200.00/mo` even after clicking `Load illustrative example`.
   - Reproducing against production (`next start`, as configured in `playwright.config.ts`) loaded the 2-line example (`$2,264.00/mo`), submitted `POST /api/reports`, and displayed `"Network error submitting your workload. Please try again."` while staying on `/analyze`.
2. **`AI intake failure falls back gracefully without blocking manual entry`** (Chromium + Mobile Chrome)
   - Expected UI message matching `/ai intake not configured/i`.
   - Prior dev-mode failure snapshots showed the textarea remained empty (`0/2000`) after clicking `Use example prompt`, and the callout never appeared.
   - Independently, hitting the real unmocked `POST /api/intake` endpoint under `next start` without `.env` crashed with an HTTP 500 error instead of returning `503` JSON with `code: "MISSING_API_KEY"`.

Only the 2 `health endpoint exposes no secrets` tests passed in the original run.

## 2. Root Cause

Three linked issues caused both failures:

1. **Missing-secret crash in `hashIpForRateLimit()` under `NODE_ENV=production` (`src/lib/security/tokens.ts`)**
   - `POST /api/reports`, `POST /api/intake`, `POST /api/alerts`, and `POST /api/reports/[id]/save` all invoke `checkRateLimit()` → `hashIpForRateLimit()` → `getSessionSecret()`.
   - `getSessionSecret()` threw `Error: APP_SESSION_SECRET environment variable must be configured in production.` whenever `APP_SESSION_SECRET` was unset (or empty string `""` passed through `??`).
   - Even in stateless preview mode (no Supabase, no cookie signing) and missing-AI-key mode (`503 MISSING_API_KEY`), Next.js returned an unhandled HTTP **500 HTML** page instead of JSON.
   - Reproducing via Playwright against `next start` logged:
     `⨯ Error: APP_SESSION_SECRET environment variable must be configured in production.`
2. **Unconditional `await res.json()` error handling (`workload-analyzer.tsx`, `ai-intake-panel.tsx`)**
   - Both client components called `await res.json()` before guarding against non-JSON responses.
   - When the server returned an HTML 500 response, JSON parsing threw `SyntaxError`, landing in the generic `catch` block and displaying a misleading `"Network error..."` message instead of an honest server/fallback error.
3. **Cross-origin dev HMR blocked for `127.0.0.1` (`next.config.ts`)**
   - The prior run's `.next/dev/logs/next-development.log` recorded:
     `Blocked cross-origin request to Next.js dev resource /_next/hmr from "127.0.0.1".`
   - Because `playwright.config.ts` targets `http://127.0.0.1:3000` with `reuseExistingServer: !process.env.CI`, reusing a running `next dev` server (bound to `localhost`) caused Next.js 16 to block dev client requests from `127.0.0.1`, preventing interactive button handlers (`Load illustrative example`, `Use example prompt`) from updating React state in the original 4-failure run.

## 3. Files Modified

- `src/lib/security/tokens.ts`
- `src/components/analyzer/workload-analyzer.tsx`
- `src/components/analyzer/ai-intake-panel.tsx`
- `next.config.ts`
- `tests/integration/api-security.test.ts`
- `tests/component/analyzer.test.tsx`
- `e2e/tokenpilot.spec.ts`
- `QA_REPORT.md` (created)

## 4. Actual Fix

- **`src/lib/security/tokens.ts`**:
  - Preserved `getSessionSecret()` strict failure in production for session-signing callers.
  - Added `getRateLimitSalt()` used solely by `hashIpForRateLimit(ip)`: prefers trimmed `IP_HASH_SALT`, then trimmed `APP_SESSION_SECRET` (>= 16 chars), then `getSessionSecret()` outside production, and finally generates/caches a **per-process CSPRNG ephemeral salt** (`crypto.randomBytes(32).toString("hex")`) in production when neither variable is set, logging a one-time warning without exposing any secret.
  - Stateless `POST /api/reports` now returns HTTP `200` with `{ persisted: false, id: "preview", calculation, notice }`.
  - Unconfigured `POST /api/intake` now returns HTTP `503` JSON with `{ code: "MISSING_API_KEY", error: ... }`.
- **`src/components/analyzer/workload-analyzer.tsx`**:
  - Guarded `res.json()` parsing with `try/catch` so non-JSON server errors display an honest `"Unable to calculate report. Please try again."` message instead of falsely reporting a network error.
  - Verified presence of `data.calculation` (or `data.persisted && data.id`) before navigating to `/report/...`.
- **`src/components/analyzer/ai-intake-panel.tsx`**:
  - Guarded `res.json()` parsing with `try/catch` so non-JSON server errors display the honest fallback message directing users to manual entry.
  - Verified `data.lines` is a non-empty array before setting parsed output.
  - Existing `Callout` (`tone="warning"`, `role="status"`, title `"AI intake not configured"`) renders accessibly on `MISSING_API_KEY` without blocking manual entry or calculation.
- **`next.config.ts`**:
  - Added `allowedDevOrigins: ["127.0.0.1"]` per Next.js 16 documentation (`node_modules/next/dist/docs/app/api-reference/config/next-config-js/allowedDevOrigins.md`) so local dev sessions reused via `127.0.0.1` are not blocked.

No validation rules were removed, no default savings were fabricated, no navigation was hardcoded, and no existing Playwright assertions were weakened or skipped.

## 5. Tests Added

- **`tests/integration/api-security.test.ts`**
  - `returns stateless preview report in production when APP_SESSION_SECRET and Supabase are unset`
  - `returns 503 MISSING_API_KEY JSON in production when AI key and session secret are unset`
- **`tests/component/analyzer.test.tsx`**
  - `shows AI intake not configured callout on 503 MISSING_API_KEY without disabling calculation`
  - `handles non-JSON 500 responses gracefully in AI intake and report calculation`
- **`e2e/tokenpilot.spec.ts`**
  - `unmocked AI intake reports missing configuration cleanly and allows deterministic calculation` (hits real `/api/intake`, verifies `503` + `code: "MISSING_API_KEY"` + visible `"AI intake not configured"` callout + enabled calculate button + real navigation to `/report/preview` with optimization lever summary).

## 6. Commands Executed

| Command | Result |
| --- | --- |
| `npm run lint` | Passed (exit 0) |
| `npm run typecheck` | Passed (exit 0) |
| `npm run test` | Passed — 4 test files, 38/38 tests passed |
| `npm run build` | Passed — Next.js 16.5.3 Turbopack production build succeeded |
| `npm run test:e2e` | Passed — 8/8 Playwright tests passed in 3.3s |

Notes on command execution environment:
- `npm run lint` and `npm run typecheck` ran inside the standard sandbox and exited `0`.
- `npm run test` ran outside the sandbox because Vitest's `jsdom` resolution walked up to `/Users/anujpote178/package.json` (`EPERM` in sandbox).
- `npm run build` and `npm run test:e2e` ran outside the sandbox because Turbopack PostCSS worker IPC and Playwright's local server/browser require loopback TCP (`127.0.0.1`, `EPERM` / `ERR_ACCESS_DENIED` in sandbox).

## 7. Desktop Results (`chromium`)

All 4 tests passed:

- `navigates from landing page to analyzer and calculates deterministic savings` — **PASS** (881ms)
- `AI intake failure falls back gracefully without blocking manual entry` — **PASS** (658ms)
- `health endpoint exposes no secrets` — **PASS** (36ms)
- `unmocked AI intake reports missing configuration cleanly and allows deterministic calculation` — **PASS** (882ms)

## 8. Mobile Results (`mobile-chrome`, Pixel 5)

All 4 tests passed:

- `navigates from landing page to analyzer and calculates deterministic savings` — **PASS** (2.1s)
- `AI intake failure falls back gracefully without blocking manual entry` — **PASS** (373ms)
- `health endpoint exposes no secrets` — **PASS** (31ms)
- `unmocked AI intake reports missing configuration cleanly and allows deterministic calculation` — **PASS** (482ms)

## 9. Remaining Known Limitations

- **No database configured locally**: Without `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, reports run in honest stateless preview mode (`/report/preview`, `persisted: false`), and saving reports / price-change alerts return `503 DATABASE_NOT_CONFIGURED`.
- **No AI provider key configured locally**: Without `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` matching `AI_PROVIDER`, `POST /api/intake` returns `503 MISSING_API_KEY` and displays `"AI intake not configured"` while manual entry remains fully usable.
- **Ephemeral rate-limit salt warning**: When neither `IP_HASH_SALT` nor `APP_SESSION_SECRET` is configured in production, rate-limit IP hashing uses an ephemeral per-process CSPRNG salt and logs a one-time warning; rate-limit buckets are process-local and reset on restart until Supabase + env secrets are provisioned.
- **Next.js workspace root warning**: `next build` / `next start` emit a non-fatal warning about `/Users/anujpote178/package-lock.json` existing outside the repository root.
- **Recharts jsdom warning in unit tests**: `ReportDashboard` component test logs a Recharts `width(0) and height(0)` warning in jsdom (no layout API); all assertions pass.
- **Unmodified untracked file**: `AGENTS.md` (auto-generated by `next dev`) remains untracked as before this task.
