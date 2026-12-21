# TokenPilot — System Architecture

## 1. High-Level System Diagram

```mermaid
flowchart TB
  subgraph Client["Browser (Next.js App Router + React 19 + Tailwind v4)"]
    Landing["/ Landing Page (Lazy R3F 3D Hero + SVG Fallback)"]
    Analyzer["/analyze Multi-Line Builder + localStorage"]
    Report["/report/[id] Results Dashboard + Recharts"]
    Preview["/report/preview Stateless Fallback (no DB)"]
    Share["/share/[slug] Public Sanitized Report + OG"]
  end

  subgraph Server["Next.js Server (Route Handlers + Server Components)"]
    HealthAPI["GET /api/health"]
    IntakeAPI["POST /api/intake (Rate Limit + $5/day Guard)"]
    ReportsAPI["POST /api/reports (Deterministic Engine)"]
    ReportGetAPI["GET /api/reports/[id] (Cookie / Token Auth)"]
    SaveAPI["POST /api/reports/[id]/save (Token + Resend)"]
    AlertAPI["POST /api/alerts (Price-Change Alerts)"]
  end

  subgraph Domain["Pure TypeScript Domain Core"]
    Catalog["src/lib/catalog (18 Sourced Models)"]
    Engine["src/lib/cost-engine (6-Step Sequence)"]
    Schemas["src/lib/schemas (Zod Contracts)"]
    Security["src/lib/security (CSPRNG + SHA-256 + IP Hash)"]
  end

  subgraph External["External Services"]
    Supa[("Supabase PostgreSQL (RLS Deny-All Default)")]
    LLM["Configurable LLM Provider (OpenAI / Anthropic / Gemini)"]
    Resend["Resend Transactional Email"]
  end

  Landing --> Analyzer
  Analyzer -->|"Plain-English text"| IntakeAPI
  IntakeAPI -->|"try_reserve_llm_budget RPC"| Supa
  IntakeAPI -->|"12s AbortController timeout"| LLM
  IntakeAPI --> Schemas
  Analyzer -->|"Validated lines"| ReportsAPI
  ReportsAPI --> Engine --> Catalog
  ReportsAPI -->|"Persist reports + lines"| Supa
  ReportsAPI -.->|"If DB unconfigured"| Preview
  Report --> ReportGetAPI --> Supa
  Report --> SaveAPI
  SaveAPI --> Security
  SaveAPI --> Supa
  SaveAPI --> Resend
  Report --> AlertAPI --> Supa
  Share -->|"Strict public projection"| Supa
```

---

## 2. Data Flow & Security Boundaries

1. **Anonymous Cost Calculation**: Visitor submits structured workload lines to `POST /api/reports`. Inputs are validated with Zod (`max 15 lines`, `max 64 KB`), labels are scrubbed of accidental emails/URLs, and `calculateReport()` executes deterministically. If Supabase is configured, the report is persisted with a random `public_slug` and an `owner_session_hash` bound to an `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookie.
2. **Public vs. Private Isolation**: Private lead data (`email`, `company_name`, `role`, `spend_band`), hashed access tokens (`report_access_tokens`), and alert emails (`price_alert_subscriptions`) reside in separate tables. `/share/[slug]` queries strictly allowlisted columns from `reports` (`WHERE is_public = true`) and `workload_lines`.
3. **Expiring Report Access Tokens**: Saving a report generates a 32-byte CSPRNG raw token delivered inside the Resend email link; only its SHA-256 hash and `expires_at` (30 days) are persisted.
4. **LLM Endpoint Security**: `POST /api/intake` enforces a 16 KB body limit, 2,000-character description cap, 10 req / 10 min per-IP rate limit (daily-salted SHA-256 IP hash), atomic Postgres budget reservation capped at `$5.00/day`, 12s timeout, `max_tokens: 1000`, and strict Zod validation. Failed calls reconcile reservations down to `$0` (or keep `$0.025` for malformed model outputs) so budgets cannot be bypassed.

---

## 3. Stack Decisions

- **Next.js 16 (App Router) + React 19 + Strict TypeScript**: Unified SSR/SSG + Route Handlers, dynamic OG images via `next/og`, `noUncheckedIndexedAccess` and `noImplicitOverride` for safer financial math.
- **Tailwind CSS v4**: Zero-runtime design tokens mapped via `@theme inline` matching the dark navy / deep green / teal identity.
- **Three.js / React Three Fiber**: Isolated behind `next/dynamic({ ssr: false })` with WebGL error boundary, `prefers-reduced-motion` detection, and static SVG fallback.
- **Recharts**: Accessible responsive financial charts inside `/report/[id]`.
- **Supabase PostgreSQL**: ACID transactions for atomic `$5/day` budget RPCs and rate-limit buckets, plus RLS deny-all defaults.
- **Resend**: Reliable transactional email with HTML + plaintext templates.

---

## 4. Cost & Latency Controls

- **Zero LLM calls in the calculation hot path** (`< 5 ms` pure CPU math).
- **Dynamic code splitting** keeps Three.js off `/analyze`, `/report/[id]`, and `/share/[slug]`.
- **Hard `$5.00/day` AI spend cap** enforced server-side via Postgres row-locking (`FOR UPDATE`).
- **In-memory pricing catalog** versioned with `PRICING_SNAPSHOT_TAG = "2026-12-v1"` — zero external API lookups during pricing calculation.

---

## 5. Scalability Plan: 10,000 Reports / Day

At `10,000` reports/day:
- Average throughput: `~0.12 writes/sec`; peak burst (~15×): `~2–5 writes/sec`.
- **Compute**: Stateless Next.js route handlers scale horizontally on Vercel Fluid Compute with zero sticky sessions.
- **Database**: `10,000` reports/day ≈ `300,000` rows/month (~150 MB–300 MB/month in Postgres with JSONB breakdowns). Standard Supabase Pro easily absorbs this load with existing indexes on `public_slug`, `owner_session_hash`, `created_at DESC`, and `(report_id, line_order)`.
- **Rate Limiting & Caching**: Above `~50 req/s`, migrate `check_rate_limit` from Postgres upserts to Upstash Redis sliding windows to eliminate hot row contention. Cache public `/share/[slug]` pages with short ISR/CDN tags (`revalidate = 60` + tag invalidation on visibility toggle).
- **Email & Retention**: Offload Resend delivery to a durable queue (e.g., Vercel Queues) with exponential backoff; prune expired `rate_limit_buckets` nightly and archive `llm_usage_daily` rows older than 12 months.
- **Cost Controls**: At 10% AI-intake adoption (1,000 AI calls/day) on `gpt-6-luna`, expected daily AI cost is `~$0.30–$1.50/day`, safely below the `$5.00/day` ceiling; adjust cap dynamically only with authenticated billing alerts.
