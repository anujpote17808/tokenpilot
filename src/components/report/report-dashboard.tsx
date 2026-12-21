import Link from "next/link";
import { ArrowLeft, ExternalLink, Sparkles, CheckCircle2, MinusCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Callout } from "@/components/ui/callout";
import { Card } from "@/components/ui/card";
import { SavingsChart } from "./savings-chart";
import { SaveReportPanel } from "./save-report-panel";
import { PriceAlertCard } from "./price-alert-card";
import { CopyShareLink } from "@/components/share/copy-share-link";
import type { ReportCalculationResult } from "@/lib/cost-engine/types";
import {
  PROVIDER_LABELS,
  QUALITY_REQUIREMENT_LABELS,
  TASK_TYPE_LABELS,
} from "@/lib/schemas/workload";
import { formatNumber, formatPercent, formatUsd } from "@/lib/utils";

export interface ReportDashboardProps {
  report: ReportCalculationResult;
  mode: "owner" | "public_share" | "preview";
  reportId?: string;
  shareUrl?: string;
  persisted?: boolean;
  previewNotice?: string;
}

export function ReportDashboard({
  report,
  mode,
  reportId,
  shareUrl,
  persisted = true,
  previewNotice,
}: ReportDashboardProps) {
  const watchedProviders = Array.from(
    new Set(report.lines.map((l) => l.input.provider))
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={mode === "public_share" ? "teal" : "emerald"}>
              {mode === "public_share"
                ? "Public sanitized report"
                : mode === "preview"
                  ? "Stateless preview"
                  : "Cost optimization report"}
            </Badge>
            <span className="font-mono text-xs text-ink-muted">
              Snapshot {report.pricingSnapshotTag}
            </span>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {report.monthlySavingsUsd > 0
              ? `${formatUsd(report.monthlySavingsUsd)}/mo in modeled savings`
              : "Workload cost baseline"}
          </h1>
          <p className="text-sm text-ink-secondary">
            Deterministic calculation across {report.lines.length} workload line(s). Zero
            LLM math. No private email or company data shown on public links.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {shareUrl ? <CopyShareLink url={shareUrl} /> : null}
          <Link
            href="/analyze"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 text-xs font-medium text-ink-secondary hover:border-line-strong hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {mode === "public_share" ? "Run your own analysis" : "Edit workloads"}
          </Link>
        </div>
      </div>

      {mode === "preview" && previewNotice ? (
        <Callout tone="warning" title="Running without database persistence">
          <p className="text-xs">{previewNotice}</p>
        </Callout>
      ) : null}

      {/* Top KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="p-5">
          <p className="text-xs text-ink-muted">Current monthly spend</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-ink tabular-nums">
            {formatUsd(report.currentMonthlyUsd)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-ink-muted">Optimized monthly spend</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-teal-accent tabular-nums">
            {formatUsd(report.optimizedMonthlyUsd)}
          </p>
        </Card>
        <Card className="border-emerald-accent/30 bg-deep-green p-5">
          <p className="text-xs text-emerald-accent/85">Monthly savings</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-accent tabular-nums">
            {formatUsd(report.monthlySavingsUsd)}
          </p>
        </Card>
        <Card className="border-emerald-accent/30 bg-deep-green p-5">
          <p className="text-xs text-emerald-accent/85">Annual savings</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-accent tabular-nums">
            {formatUsd(report.annualSavingsUsd, { decimals: 0 })}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-ink-muted">Savings percentage</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-ink tabular-nums">
            {formatPercent(report.savingsPct)}
          </p>
        </Card>
      </div>

      {/* Conditional callouts */}
      {report.calloutMode === "committed_capacity" ? (
        <Callout
          tone="success"
          title="High-impact opportunity: Meterline committed capacity"
        >
          <p className="text-xs leading-relaxed text-ink-secondary">
            Your modeled savings exceed <strong className="text-ink">$1,000/month</strong>.
            Meterline&apos;s committed-capacity program locks in an additional{" "}
            <strong className="text-emerald-accent">20% discount</strong> strictly on
            your post-optimization routed spend (already isolated as lever 6 below so
            savings are never double-counted).
          </p>
          {mode !== "public_share" ? (
            <a
              href="#save-report"
              className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-accent hover:underline"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Save this report to request a Meterline capacity review
            </a>
          ) : null}
        </Callout>
      ) : null}

      {report.calloutMode === "low_savings" && mode !== "public_share" ? (
        <PriceAlertCard
          reportId={reportId}
          watchedProviders={watchedProviders}
          persisted={persisted}
        />
      ) : null}

      {/* Recharts Visualizations */}
      <SavingsChart report={report} />

      {/* Aggregated Lever Breakdown */}
      <Card className="p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-ink">Optimization lever summary</h2>
          <p className="text-xs text-ink-muted">
            Ordered sequentially — each lever operates only on remaining eligible spend.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-ink-muted">
                <th className="py-2.5 pr-4 font-medium">Lever</th>
                <th className="py-2.5 px-4 font-medium text-right">Monthly savings</th>
                <th className="py-2.5 px-4 font-medium text-right">Annual savings</th>
                <th className="py-2.5 pl-4 font-medium text-right">Share of total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {report.leversSummary.map((lever) => (
                <tr key={lever.id}>
                  <td className="py-3 pr-4 font-medium text-ink">{lever.label}</td>
                  <td className="py-3 px-4 text-right font-mono text-emerald-accent tabular-nums">
                    {formatUsd(lever.monthlySavingsUsd)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-ink-secondary tabular-nums">
                    {formatUsd(lever.monthlySavingsUsd * 12, { decimals: 0 })}
                  </td>
                  <td className="py-3 pl-4 text-right font-mono text-ink-secondary tabular-nums">
                    {formatPercent(lever.shareOfTotalSavingsPct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Per-Line Detailed Breakdown */}
      <div className="space-y-5">
        <h2 className="text-xl font-semibold tracking-tight text-ink">
          Per-workload breakdown
        </h2>

        {report.lines.map((line, idx) => (
          <Card key={line.lineId} className="p-6 space-y-6">
            <div className="flex flex-col justify-between gap-4 border-b border-line pb-5 sm:flex-row sm:items-start">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-teal-accent">
                    #{String(idx + 1).padStart(2, "0")}
                  </span>
                  <h3 className="text-lg font-semibold text-ink">{line.label}</h3>
                  <Badge tone="neutral">{TASK_TYPE_LABELS[line.input.taskType]}</Badge>
                  <Badge tone="teal">
                    {QUALITY_REQUIREMENT_LABELS[line.input.qualityRequirement]}
                  </Badge>
                </div>
                <p className="text-xs text-ink-muted font-mono tabular-nums">
                  {formatNumber(line.input.monthlyRequests)} req/mo ·{" "}
                  {formatNumber(line.input.avgInputTokens)} in /{" "}
                  {formatNumber(line.input.avgOutputTokens)} out tokens ·{" "}
                  {line.input.repeatedPrefixPct}% repeated prefix ·{" "}
                  {line.input.batchEligiblePct}% batch eligible
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs text-ink-muted">Line savings</p>
                <p className="font-mono text-xl font-semibold text-emerald-accent tabular-nums">
                  {formatUsd(line.monthlySavingsUsd)}/mo ({formatPercent(line.savingsPct)})
                </p>
              </div>
            </div>

            {/* Current vs Recommended */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-line bg-[#08151f] p-4 space-y-1.5">
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-muted">
                  Current model
                </p>
                <p className="text-base font-semibold text-ink">
                  {line.currentModel.displayName}
                </p>
                <p className="text-xs text-ink-secondary">
                  {PROVIDER_LABELS[line.currentModel.provider]} · {line.currentModel.tierClass}
                </p>
                <p className="font-mono text-xs text-ink-muted tabular-nums pt-1">
                  Input {formatUsd(line.currentInputCostUsd)} + Output{" "}
                  {formatUsd(line.currentOutputCostUsd)} ={" "}
                  <strong className="text-ink">{formatUsd(line.baselineMonthlyUsd)}/mo</strong>
                </p>
              </div>
              <div className="rounded-xl border border-teal-accent/30 bg-deep-green p-4 space-y-1.5">
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-teal-accent">
                  Recommended model
                </p>
                <p className="text-base font-semibold text-ink">
                  {line.recommendedModel.displayName}
                </p>
                <p className="text-xs text-ink-secondary">
                  {PROVIDER_LABELS[line.recommendedModel.provider]} · Tier{" "}
                  {line.recommendedModel.taskRank}/3 for{" "}
                  {TASK_TYPE_LABELS[line.input.taskType]}
                </p>
                <p className="text-xs leading-relaxed text-ink-secondary pt-1">
                  {line.recommendedModel.rationale}
                </p>
              </div>
            </div>

            {/* Top 3 Eligible Alternatives */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-ink">
                Top 3 eligible model alternatives (standard published rates)
              </h4>
              <div className="grid gap-3 md:grid-cols-3">
                {line.topAlternatives.map((alt) => (
                  <div
                    key={`${alt.provider}-${alt.modelId}`}
                    className="rounded-xl border border-line bg-[#08151f] p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-ink">{alt.displayName}</p>
                        <p className="text-[11px] text-ink-muted">
                          {PROVIDER_LABELS[alt.provider]} · Tier {alt.taskRank}/3
                        </p>
                      </div>
                      <Badge tone={alt.savingsVsCurrentUsd > 0 ? "emerald" : "neutral"}>
                        {alt.savingsVsCurrentUsd > 0
                          ? `-${formatPercent(alt.savingsVsCurrentPct, 0)}`
                          : "Baseline"}
                      </Badge>
                    </div>
                    <p className="font-mono text-xs text-ink tabular-nums">
                      Est. {formatUsd(alt.estimatedMonthlyUsd)}/mo
                    </p>
                    <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                      ${alt.inputPer1M.toFixed(2)} in / ${alt.outputPer1M.toFixed(2)} out per 1M
                    </p>
                    <div className="flex flex-wrap gap-1.5 text-[10px]">
                      {alt.supportsCaching ? <Badge tone="teal">Cache</Badge> : null}
                      {alt.supportsBatch ? <Badge tone="neutral">Batch</Badge> : null}
                    </div>
                    <a
                      href={alt.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-teal-accent hover:underline"
                    >
                      Official pricing
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                ))}
              </div>
            </div>

            {/* Individual levers for this line */}
            <div className="space-y-2.5">
              <h4 className="text-sm font-semibold text-ink">
                Step-by-step lever math
              </h4>
              <div className="divide-y divide-line rounded-xl border border-line bg-[#08151f]">
                {line.levers.map((lever) => (
                  <div
                    key={lever.id}
                    className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-start"
                  >
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex items-center gap-2">
                        {lever.applied ? (
                          <CheckCircle2
                            className="h-4 w-4 text-emerald-accent shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <MinusCircle
                            className="h-4 w-4 text-ink-muted shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="text-sm font-medium text-ink">{lever.label}</span>
                      </div>
                      <p className="text-xs leading-relaxed text-ink-secondary pl-6">
                        {lever.explanation}
                      </p>
                    </div>
                    <div className="pl-6 sm:pl-0 sm:text-right shrink-0">
                      <p className="font-mono text-sm font-semibold text-emerald-accent tabular-nums">
                        {lever.monthlySavingsUsd > 0
                          ? `-${formatUsd(lever.monthlySavingsUsd)}/mo`
                          : "$0.00/mo"}
                      </p>
                      <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                        {formatUsd(lever.spendBeforeUsd)} → {formatUsd(lever.spendAfterUsd)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Save report panel (owner / preview mode only) */}
      {mode !== "public_share" && reportId ? (
        <SaveReportPanel reportId={reportId} persisted={persisted} />
      ) : null}

      {/* Methodology & Assumptions */}
      <Card className="p-6 space-y-4">
        <h2 className="text-lg font-semibold text-ink">
          Calculation methodology &amp; assumptions
        </h2>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-muted">
              Ordered sequence
            </h3>
            <ul className="space-y-1.5 text-xs leading-relaxed text-ink-secondary">
              {report.methodologySteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-muted">
              Pricing assumptions
            </h3>
            <ul className="list-disc pl-4 space-y-1.5 text-xs leading-relaxed text-ink-secondary">
              {report.assumptions.map((assumption, idx) => (
                <li key={idx}>{assumption}</li>
              ))}
            </ul>
          </div>
        </div>
      </Card>
    </div>
  );
}
