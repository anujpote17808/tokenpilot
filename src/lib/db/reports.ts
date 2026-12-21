import { getSupabaseAdmin } from "./supabase";
import type {
  ReportCalculationResult,
  WorkloadLineResult,
} from "@/lib/cost-engine/types";
import type { QualityRequirement, SaveReportRequest } from "@/lib/schemas/workload";
import {
  generatePublicSlug,
  generateSecureToken,
  sanitizePublicLabel,
  sha256Hex,
} from "@/lib/security/tokens";

export interface StoredPublicReport {
  id: string;
  publicSlug: string;
  isPublic: boolean;
  calculation: ReportCalculationResult;
}

/**
 * Strictly allowlisted columns returned for reports — NEVER selects owner_session_hash,
 * email_leads, report_access_tokens, or price_alert_subscriptions.
 */
const PUBLIC_REPORT_COLUMNS =
  "id, public_slug, is_public, pricing_snapshot_tag, currency, current_monthly_usd, optimized_monthly_usd, monthly_savings_usd, annual_savings_usd, savings_pct, callout_mode, levers_summary_json, assumptions_json, methodology_json, input_source, created_at";

const PUBLIC_LINE_COLUMNS =
  "line_order, label, quality_requirement, result_json";

interface RawReportRow {
  id: string;
  public_slug: string;
  is_public: boolean;
  pricing_snapshot_tag: string;
  currency: "USD";
  current_monthly_usd: number | string;
  optimized_monthly_usd: number | string;
  monthly_savings_usd: number | string;
  annual_savings_usd: number | string;
  savings_pct: number | string;
  callout_mode: "committed_capacity" | "low_savings" | "standard";
  levers_summary_json: ReportCalculationResult["leversSummary"];
  assumptions_json: string[];
  methodology_json: string[];
  input_source: "manual" | "ai_assisted";
  created_at: string;
}

interface RawLineRow {
  line_order: number;
  label: string;
  quality_requirement: QualityRequirement;
  result_json: WorkloadLineResult;
}

function hydrateReport(row: RawReportRow, lineRows: RawLineRow[]): StoredPublicReport {
  const qualityRequirementSummary: Record<QualityRequirement, number> = {
    must_stay_frontier: 0,
    good_enough: 0,
    cheapest_that_works: 0,
  };
  for (const lr of lineRows) {
    qualityRequirementSummary[lr.quality_requirement] += 1;
  }

  return {
    id: row.id,
    publicSlug: row.public_slug,
    isPublic: row.is_public,
    calculation: {
      pricingSnapshotTag: row.pricing_snapshot_tag,
      currency: row.currency,
      calculatedAt: row.created_at,
      currentMonthlyUsd: Number(row.current_monthly_usd),
      optimizedMonthlyUsd: Number(row.optimized_monthly_usd),
      monthlySavingsUsd: Number(row.monthly_savings_usd),
      annualSavingsUsd: Number(row.annual_savings_usd),
      savingsPct: Number(row.savings_pct),
      calloutMode: row.callout_mode,
      leversSummary: row.levers_summary_json,
      assumptions: row.assumptions_json,
      methodologySteps: row.methodology_json,
      lines: lineRows
        .sort((a, b) => a.line_order - b.line_order)
        .map((l) => l.result_json),
      qualityRequirementSummary,
    },
  };
}

export async function createPersistedReport(params: {
  calculation: ReportCalculationResult;
  ownerSessionHash: string;
  inputSource: "manual" | "ai_assisted";
}): Promise<{ id: string; publicSlug: string }> {
  const supabase = getSupabaseAdmin();
  const publicSlug = generatePublicSlug(12);

  const { data: reportRow, error: reportError } = await supabase
    .from("reports")
    .insert({
      public_slug: publicSlug,
      is_public: false,
      owner_session_hash: params.ownerSessionHash,
      pricing_snapshot_tag: params.calculation.pricingSnapshotTag,
      currency: params.calculation.currency,
      current_monthly_usd: params.calculation.currentMonthlyUsd,
      optimized_monthly_usd: params.calculation.optimizedMonthlyUsd,
      monthly_savings_usd: params.calculation.monthlySavingsUsd,
      annual_savings_usd: params.calculation.annualSavingsUsd,
      savings_pct: Number(params.calculation.savingsPct.toFixed(2)),
      callout_mode: params.calculation.calloutMode,
      levers_summary_json: params.calculation.leversSummary,
      assumptions_json: params.calculation.assumptions,
      methodology_json: params.calculation.methodologySteps,
      input_source: params.inputSource,
    })
    .select("id, public_slug")
    .single();

  if (reportError || !reportRow) {
    throw new Error(`Failed to persist report: ${reportError?.message ?? "unknown"}`);
  }

  const lineInserts = params.calculation.lines.map((line, index) => {
    const safeLabel = sanitizePublicLabel(line.label);
    return {
      report_id: reportRow.id,
      line_order: index,
      label: safeLabel,
      provider: line.input.provider,
      model_id: line.input.modelId,
      monthly_requests: line.input.monthlyRequests,
      avg_input_tokens: line.input.avgInputTokens,
      avg_output_tokens: line.input.avgOutputTokens,
      task_type: line.input.taskType,
      quality_requirement: line.input.qualityRequirement,
      repeated_prefix_pct: line.input.repeatedPrefixPct,
      batch_eligible_pct: line.input.batchEligiblePct,
      recommended_provider: line.recommendedModel.provider,
      recommended_model_id: line.recommendedModel.modelId,
      baseline_monthly_usd: line.baselineMonthlyUsd,
      optimized_monthly_usd: line.optimizedMonthlyUsd,
      monthly_savings_usd: line.monthlySavingsUsd,
      result_json: {
        ...line,
        label: safeLabel,
        input: { ...line.input, label: safeLabel },
      },
    };
  });

  const { error: linesError } = await supabase.from("workload_lines").insert(lineInserts);
  if (linesError) {
    // Best-effort cleanup of orphan report
    await supabase.from("reports").delete().eq("id", reportRow.id);
    throw new Error(`Failed to persist workload lines: ${linesError.message}`);
  }

  return { id: reportRow.id as string, publicSlug: reportRow.public_slug as string };
}

export async function getReportByIdForOwner(params: {
  id: string;
  ownerSessionHash?: string;
  accessToken?: string;
}): Promise<{ authorized: boolean; report: StoredPublicReport | null; tokenExpired?: boolean }> {
  const supabase = getSupabaseAdmin();

  const { data: row, error } = await supabase
    .from("reports")
    .select(`${PUBLIC_REPORT_COLUMNS}, owner_session_hash`)
    .eq("id", params.id)
    .maybeSingle();

  if (error || !row) {
    return { authorized: false, report: null };
  }

  const typedRow = row as unknown as RawReportRow & { owner_session_hash: string };

  let authorized = false;
  let tokenExpired = false;

  if (params.ownerSessionHash && typedRow.owner_session_hash === params.ownerSessionHash) {
    authorized = true;
  }

  if (!authorized && params.accessToken) {
    const tokenHash = sha256Hex(params.accessToken);
    const { data: tokenRow } = await supabase
      .from("report_access_tokens")
      .select("id, expires_at")
      .eq("report_id", params.id)
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (tokenRow) {
      if (new Date(tokenRow.expires_at as string).getTime() > Date.now()) {
        authorized = true;
        await supabase
          .from("report_access_tokens")
          .update({ used_at: new Date().toISOString() })
          .eq("id", tokenRow.id);
      } else {
        tokenExpired = true;
      }
    }
  }

  if (!authorized) {
    return { authorized: false, report: null, tokenExpired };
  }

  const { data: lineRows } = await supabase
    .from("workload_lines")
    .select(PUBLIC_LINE_COLUMNS)
    .eq("report_id", params.id)
    .order("line_order", { ascending: true });

  return {
    authorized: true,
    report: hydrateReport(typedRow, (lineRows ?? []) as unknown as RawLineRow[]),
  };
}

/**
 * STRICTLY PUBLIC lookup by slug. Only returns reports where is_public = true.
 * Never touches email_leads, report_access_tokens, or owner_session_hash.
 */
export async function getPublicReportBySlug(
  slug: string
): Promise<StoredPublicReport | null> {
  const supabase = getSupabaseAdmin();

  const { data: row, error } = await supabase
    .from("reports")
    .select(PUBLIC_REPORT_COLUMNS)
    .eq("public_slug", slug)
    .eq("is_public", true)
    .maybeSingle();

  if (error || !row) return null;

  const typedRow = row as unknown as RawReportRow;
  const { data: lineRows } = await supabase
    .from("workload_lines")
    .select(PUBLIC_LINE_COLUMNS)
    .eq("report_id", typedRow.id)
    .order("line_order", { ascending: true });

  return hydrateReport(typedRow, (lineRows ?? []) as unknown as RawLineRow[]);
}

export async function saveLeadAndIssueToken(params: {
  reportId: string;
  payload: SaveReportRequest;
}): Promise<{
  duplicate: boolean;
  publicSlug: string;
  rawAccessToken: string;
  expiresAt: string;
}> {
  const supabase = getSupabaseAdmin();
  const normalizedEmail = params.payload.email.trim().toLowerCase();

  // Check for existing submission on this report to handle duplicates gracefully
  const { data: existing } = await supabase
    .from("email_leads")
    .select("id, submission_count")
    .eq("report_id", params.reportId)
    .eq("email_normalized", normalizedEmail)
    .maybeSingle();

  let duplicate = false;
  if (existing) {
    duplicate = true;
    await supabase
      .from("email_leads")
      .update({
        company_name: params.payload.companyName || null,
        role: params.payload.role || null,
        spend_band: params.payload.spendBand ?? null,
        submission_count: Number(existing.submission_count) + 1,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
  } else {
    const { error: insertErr } = await supabase.from("email_leads").insert({
      report_id: params.reportId,
      email: params.payload.email.trim(),
      email_normalized: normalizedEmail,
      company_name: params.payload.companyName || null,
      role: params.payload.role || null,
      spend_band: params.payload.spendBand ?? null,
    });
    if (insertErr) {
      throw new Error(`Failed to save report lead: ${insertErr.message}`);
    }
  }

  // Flip report public flag if requested
  const { data: updatedReport, error: updateErr } = await supabase
    .from("reports")
    .update({
      is_public: params.payload.makePublic ?? true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.reportId)
    .select("public_slug")
    .single();

  if (updateErr || !updatedReport) {
    throw new Error("Failed to update report visibility.");
  }

  // Issue 30-day CSPRNG access token; store only SHA-256 hash
  const rawAccessToken = generateSecureToken(32);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  const { error: tokenErr } = await supabase.from("report_access_tokens").insert({
    report_id: params.reportId,
    token_hash: sha256Hex(rawAccessToken),
    purpose: "report_access",
    expires_at: expiresAt,
  });

  if (tokenErr) {
    throw new Error("Failed to issue access token.");
  }

  return {
    duplicate,
    publicSlug: updatedReport.public_slug as string,
    rawAccessToken,
    expiresAt,
  };
}

export async function subscribePriceAlert(params: {
  email: string;
  reportId?: string;
  watchedProviders: string[];
}): Promise<{ duplicate: boolean }> {
  const supabase = getSupabaseAdmin();
  const normalizedEmail = params.email.trim().toLowerCase();

  const { data: existing } = await supabase
    .from("price_alert_subscriptions")
    .select("id")
    .eq("email_normalized", normalizedEmail)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("price_alert_subscriptions")
      .update({
        watched_providers: params.watchedProviders,
        is_active: true,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
    return { duplicate: true };
  }

  const { error } = await supabase.from("price_alert_subscriptions").insert({
    email_normalized: normalizedEmail,
    report_id: params.reportId ?? null,
    watched_providers: params.watchedProviders,
  });

  if (error) {
    throw new Error(`Failed to subscribe to price alerts: ${error.message}`);
  }

  return { duplicate: false };
}
