# TokenPilot Database Schema (`supabase/`)

Target: **Supabase PostgreSQL 15+**
Migration: [`supabase/migrations/0001_initial_schema.sql`](../supabase/migrations/0001_initial_schema.sql)

## Tables

| Table | Purpose | RLS Policy |
| --- | --- | --- |
| `model_pricing_snapshots` | Versioned auditable pricing snapshot (`UNIQUE (version_tag, provider, model_id)`) | Read-only for `anon`/`authenticated` where `is_active = true` |
| `reports` | Public-safe optimization summaries (`public_slug`, `owner_session_hash`, `is_public`, JSONB breakdowns) | Deny-all default (service role only) |
| `workload_lines` | Normalized per-line inputs + calculated results (`ON DELETE CASCADE`, `UNIQUE (report_id, line_order)`) | Deny-all default (service role only) |
| `email_leads` | **Private** lead capture (`UNIQUE (report_id, email_normalized)`, `submission_count`) | Deny-all default (never joined into public share queries) |
| `report_access_tokens` | SHA-256 hashed 30-day CSPRNG access tokens (`UNIQUE (token_hash)`) | Deny-all default |
| `price_alert_subscriptions` | **Private** price-change alert preferences (`UNIQUE (email_normalized)`) | Deny-all default |
| `llm_usage_daily` | Atomic `$5.00/day` LLM budget ledger (`reserved_usd`, `actual_usd`, `request_count`) | Deny-all default |
| `rate_limit_buckets` | Fixed-window hashed-IP counters surviving restarts/serverless cold starts | Deny-all default |

## Key Indexes & Constraints

- `idx_pricing_snapshots_active` — partial index on `(version_tag, provider) WHERE is_active = true`
- `idx_reports_public_slug` — partial index on `(public_slug) WHERE is_public = true`
- `idx_reports_owner_session` — index on `(owner_session_hash)`
- `idx_reports_created_at` — index on `(created_at DESC)`
- `idx_workload_lines_report` — index on `(report_id, line_order)`
- `idx_email_leads_email`, `idx_email_leads_created`
- `idx_report_tokens_report`, `idx_report_tokens_expiry`
- `idx_rate_limit_window`
- CHECK constraints enforce non-negative USD/token/request values, `0..100` percentages, valid provider/task/quality enums, and `savings_pct` within `[0, 100]`.

## Atomic Database Functions (RPCs)

All three RPCs run as `SECURITY DEFINER` with `SET search_path = public` and execute privileges revoked from `PUBLIC`, `anon`, and `authenticated` (granted strictly to `service_role`):

1. `try_reserve_llm_budget(p_day, p_estimated_usd, p_cap_usd)` — row-locks `llm_usage_daily` with `FOR UPDATE` to atomically enforce the `$5.00/day` cap under concurrency.
2. `reconcile_llm_budget(p_day, p_reserved_usd, p_actual_usd)` — reconciles reservation to actual cost (or refunds to `$0` on timeout/transient failure).
3. `check_rate_limit(p_bucket_key, p_window_start, p_max_requests)` — atomic upsert counter returning whether the request is within quota.
