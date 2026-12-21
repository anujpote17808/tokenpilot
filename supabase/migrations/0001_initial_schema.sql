-- ============================================================================
-- TokenPilot by Meterline — Initial PostgreSQL Schema & Security Migration
-- Target: Supabase PostgreSQL 15+
-- Run in Supabase SQL Editor or via `supabase db push`.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Model pricing snapshots (versioned, auditable reference data)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.model_pricing_snapshots (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_tag         text NOT NULL,
  provider            text NOT NULL CHECK (provider IN ('openai', 'anthropic', 'google', 'mistral', 'deepseek', 'together')),
  model_id            text NOT NULL,
  display_name        text NOT NULL,
  tier_class          text NOT NULL CHECK (tier_class IN ('flagship', 'mid', 'small')),
  input_per_1m        numeric(12,6) NOT NULL CHECK (input_per_1m >= 0),
  output_per_1m       numeric(12,6) NOT NULL CHECK (output_per_1m >= 0),
  cache_write_per_1m  numeric(12,6) CHECK (cache_write_per_1m >= 0),
  cache_read_per_1m   numeric(12,6) CHECK (cache_read_per_1m >= 0),
  batch_input_per_1m  numeric(12,6) CHECK (batch_input_per_1m >= 0),
  batch_output_per_1m numeric(12,6) CHECK (batch_output_per_1m >= 0),
  currency            text NOT NULL DEFAULT 'USD',
  unit                text NOT NULL DEFAULT 'per_1m_tokens',
  source_url          text NOT NULL,
  verified_at         date NOT NULL,
  is_active           boolean NOT NULL DEFAULT true,
  created_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (version_tag, provider, model_id)
);

CREATE INDEX IF NOT EXISTS idx_pricing_snapshots_active
  ON public.model_pricing_snapshots (version_tag, provider)
  WHERE is_active = true;

-- ---------------------------------------------------------------------------
-- 2. Reports (public-safe optimization summaries — NEVER stores PII/emails)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reports (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_slug           text NOT NULL UNIQUE,
  is_public             boolean NOT NULL DEFAULT false,
  owner_session_hash    text NOT NULL,
  pricing_snapshot_tag  text NOT NULL,
  currency              text NOT NULL DEFAULT 'USD',
  current_monthly_usd   numeric(14,6) NOT NULL CHECK (current_monthly_usd >= 0),
  optimized_monthly_usd numeric(14,6) NOT NULL CHECK (optimized_monthly_usd >= 0),
  monthly_savings_usd   numeric(14,6) NOT NULL CHECK (monthly_savings_usd >= 0),
  annual_savings_usd    numeric(14,6) NOT NULL CHECK (annual_savings_usd >= 0),
  savings_pct           numeric(6,2) NOT NULL CHECK (savings_pct >= 0 AND savings_pct <= 100),
  callout_mode          text NOT NULL CHECK (callout_mode IN ('committed_capacity', 'low_savings', 'standard')),
  levers_summary_json   jsonb NOT NULL,
  assumptions_json      jsonb NOT NULL,
  methodology_json      jsonb NOT NULL DEFAULT '[]'::jsonb,
  input_source          text NOT NULL CHECK (input_source IN ('manual', 'ai_assisted')),
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reports_public_slug
  ON public.reports (public_slug)
  WHERE is_public = true;

CREATE INDEX IF NOT EXISTS idx_reports_owner_session
  ON public.reports (owner_session_hash);

CREATE INDEX IF NOT EXISTS idx_reports_created_at
  ON public.reports (created_at DESC);

-- ---------------------------------------------------------------------------
-- 3. Workload lines (normalized per-line inputs + deterministic breakdowns)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workload_lines (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id             uuid NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
  line_order            int NOT NULL CHECK (line_order >= 0),
  label                 text NOT NULL DEFAULT '',
  provider              text NOT NULL CHECK (provider IN ('openai', 'anthropic', 'google', 'mistral', 'deepseek', 'together')),
  model_id              text NOT NULL,
  monthly_requests      bigint NOT NULL CHECK (monthly_requests >= 0),
  avg_input_tokens      int NOT NULL CHECK (avg_input_tokens >= 0),
  avg_output_tokens     int NOT NULL CHECK (avg_output_tokens >= 0),
  task_type             text NOT NULL CHECK (task_type IN ('chat', 'classification_extraction', 'summarisation', 'code_generation', 'rag_qa', 'agentic_multistep')),
  quality_requirement   text NOT NULL CHECK (quality_requirement IN ('must_stay_frontier', 'good_enough', 'cheapest_that_works')),
  repeated_prefix_pct   numeric(5,2) NOT NULL CHECK (repeated_prefix_pct BETWEEN 0 AND 100),
  batch_eligible_pct    numeric(5,2) NOT NULL CHECK (batch_eligible_pct BETWEEN 0 AND 100),
  recommended_provider  text NOT NULL,
  recommended_model_id  text NOT NULL,
  baseline_monthly_usd  numeric(14,6) NOT NULL CHECK (baseline_monthly_usd >= 0),
  optimized_monthly_usd numeric(14,6) NOT NULL CHECK (optimized_monthly_usd >= 0),
  monthly_savings_usd   numeric(14,6) NOT NULL CHECK (monthly_savings_usd >= 0),
  result_json           jsonb NOT NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (report_id, line_order)
);

CREATE INDEX IF NOT EXISTS idx_workload_lines_report
  ON public.workload_lines (report_id, line_order);

-- ---------------------------------------------------------------------------
-- 4. Email leads (STRICTLY PRIVATE — never joined into public share responses)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.email_leads (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id         uuid NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
  email             text NOT NULL,
  email_normalized  text NOT NULL,
  company_name      text,
  role              text,
  spend_band        text CHECK (spend_band IS NULL OR spend_band IN ('under_500', '500_to_2500', '2500_to_10000', '10000_to_50000', 'over_50000')),
  email_verified_at timestamptz,
  submission_count  int NOT NULL DEFAULT 1 CHECK (submission_count >= 1),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (report_id, email_normalized)
);

CREATE INDEX IF NOT EXISTS idx_email_leads_email ON public.email_leads (email_normalized);
CREATE INDEX IF NOT EXISTS idx_email_leads_created ON public.email_leads (created_at DESC);

-- ---------------------------------------------------------------------------
-- 5. Report access tokens (CSPRNG raw token never stored; SHA-256 hash only)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.report_access_tokens (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id   uuid NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,
  purpose     text NOT NULL CHECK (purpose IN ('report_access', 'email_verify')),
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_report_tokens_report ON public.report_access_tokens (report_id);
CREATE INDEX IF NOT EXISTS idx_report_tokens_expiry ON public.report_access_tokens (expires_at);

-- ---------------------------------------------------------------------------
-- 6. Price-change alert subscriptions (PRIVATE)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.price_alert_subscriptions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id         uuid REFERENCES public.reports(id) ON DELETE SET NULL,
  email_normalized  text NOT NULL UNIQUE,
  watched_providers text[] NOT NULL DEFAULT '{}',
  is_active         boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- 7. LLM Daily Budget Ledger ($5/day server-side hard cap)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.llm_usage_daily (
  usage_date    date PRIMARY KEY,
  reserved_usd  numeric(10,6) NOT NULL DEFAULT 0 CHECK (reserved_usd >= 0),
  actual_usd    numeric(10,6) NOT NULL DEFAULT 0 CHECK (actual_usd >= 0),
  request_count int NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- 8. Rate-limit buckets (survives serverless cold starts)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rate_limit_buckets (
  bucket_key    text NOT NULL,
  window_start  timestamptz NOT NULL,
  request_count int NOT NULL DEFAULT 1 CHECK (request_count >= 1),
  PRIMARY KEY (bucket_key, window_start)
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_window
  ON public.rate_limit_buckets (window_start);

-- ---------------------------------------------------------------------------
-- Atomic RPC: Reserve LLM budget before calling external AI provider
-- Returns true if reservation succeeded within p_cap_usd, false otherwise.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.try_reserve_llm_budget(
  p_day date,
  p_estimated_usd numeric,
  p_cap_usd numeric DEFAULT 5.0
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reserved numeric;
BEGIN
  IF p_estimated_usd < 0 OR p_cap_usd <= 0 THEN
    RETURN false;
  END IF;

  INSERT INTO public.llm_usage_daily (usage_date, reserved_usd, actual_usd, request_count)
  VALUES (p_day, 0, 0, 0)
  ON CONFLICT (usage_date) DO NOTHING;

  SELECT reserved_usd INTO v_reserved
  FROM public.llm_usage_daily
  WHERE usage_date = p_day
  FOR UPDATE;

  IF (v_reserved + p_estimated_usd) > p_cap_usd THEN
    RETURN false;
  END IF;

  UPDATE public.llm_usage_daily
  SET reserved_usd  = reserved_usd + p_estimated_usd,
      request_count = request_count + 1,
      updated_at    = now()
  WHERE usage_date = p_day;

  RETURN true;
END;
$$;

-- Reconcile actual LLM spend after response (or refund reservation on failure)
CREATE OR REPLACE FUNCTION public.reconcile_llm_budget(
  p_day date,
  p_reserved_usd numeric,
  p_actual_usd numeric
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.llm_usage_daily
  SET reserved_usd = GREATEST(0, reserved_usd - p_reserved_usd + p_actual_usd),
      actual_usd   = actual_usd + GREATEST(0, p_actual_usd),
      updated_at   = now()
  WHERE usage_date = p_day;
END;
$$;

-- Atomic sliding-window counter check
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_bucket_key text,
  p_window_start timestamptz,
  p_max_requests int
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count int;
BEGIN
  INSERT INTO public.rate_limit_buckets (bucket_key, window_start, request_count)
  VALUES (p_bucket_key, p_window_start, 1)
  ON CONFLICT (bucket_key, window_start)
  DO UPDATE SET request_count = public.rate_limit_buckets.request_count + 1
  RETURNING request_count INTO v_count;

  RETURN v_count <= p_max_requests;
END;
$$;

-- Lock down RPC execution strictly to service_role
REVOKE ALL ON FUNCTION public.try_reserve_llm_budget(date, numeric, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reconcile_llm_budget(date, numeric, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.check_rate_limit(text, timestamptz, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.try_reserve_llm_budget(date, numeric, numeric) TO service_role;
GRANT EXECUTE ON FUNCTION public.reconcile_llm_budget(date, numeric, numeric) TO service_role;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, timestamptz, int) TO service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security (Deny-all default for anon & authenticated roles)
-- All application reads/writes happen through server-side service_role routes.
-- ---------------------------------------------------------------------------
ALTER TABLE public.model_pricing_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workload_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_access_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_alert_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.llm_usage_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;

-- Public read-only access allowed ONLY for active pricing snapshots reference table
DROP POLICY IF EXISTS "public_read_pricing_snapshots" ON public.model_pricing_snapshots;
CREATE POLICY "public_read_pricing_snapshots"
  ON public.model_pricing_snapshots
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

-- Explicitly no anon/authenticated policies on reports, workload_lines, email_leads,
-- report_access_tokens, price_alert_subscriptions, llm_usage_daily, rate_limit_buckets.
-- Server routes use SUPABASE_SERVICE_ROLE_KEY which bypasses RLS with explicit column allowlists.
