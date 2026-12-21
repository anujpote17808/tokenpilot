# Success Metrics & Analytics Plan (`METRICS.md`)

> Target KPIs and guardrails for TokenPilot by Meterline (200–500 words). Actual production telemetry requires connecting a privacy-friendly analytics tool post-deployment; no baseline numbers are fabricated.

## 1. North Star Metric

**Qualified Savings Reports Saved per Week** — the count of completed reports with `monthlySavingsUsd >= $1,000` where a user voluntarily saved the report via email. This tracks real intent, trust in the deterministic math, and direct pipeline for Meterline's committed-capacity offering.

## 2. Core Funnel Metrics

| Stage | Metric | Initial Target Hypothesis |
| --- | --- | --- |
| Acquisition | Unique landing visitors → `/analyze` click-through | `>= 25%` |
| Activation | `/analyze` visitors completing a deterministic calculation | `>= 45%` |
| AI Intake assist | AI parsing success rate (valid Zod JSON, non-fallback) | `>= 90%` |
| Retention / Lead | Calculated reports saved via email | `>= 15%` |
| Viral loop | Saved reports whose `/share/[slug]` URL is opened by a 2nd visitor | `>= 25%` |
| Low-savings honesty | `<$50/mo` reports subscribing to price-change alerts | `>= 10%` |

## 3. Product Quality & Reliability Guardrails

- **Calculation correctness**: `100%` of reports satisfy `baseline - sum(levers) === optimized` (`epsilon < 1e-6`).
- **AI spend guardrail**: Daily intake spend strictly `<= $5.00/day` enforced server-side.
- **Reliability**: `POST /api/reports` p95 latency `< 400 ms`; `POST /api/intake` timeout rate `< 5%`.
- **Performance & Accessibility (mobile Lighthouse)**: Performance `>= 85`, Accessibility `>= 90`, Best Practices `>= 90`.
- **Privacy**: Zero occurrences of email, company name, or token strings appearing in any `/share/[slug]` HTML/JSON payload.

## 4. What We Intentionally Do Not Track

To respect visitor privacy and minimize compliance burden, TokenPilot avoids storing raw IP addresses (daily-salted SHA-256 hash only), raw prompt contents entered in plain-English intake, or invasive third-party ad trackers. Only aggregate counters (`llm_usage_daily`) and explicit voluntary report/lead submissions are persisted.
