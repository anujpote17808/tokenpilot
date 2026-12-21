"use client";

import * as React from "react";
import type { ReportCalculationResult } from "@tokenpilot/shared";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { apiClient } from "@/services/api-client";
import { formatPercent, formatUsd } from "@/lib/utils";

const ILLUSTRATIVE_WORKLOAD = [
  {
    id: "ex-1",
    label: "Customer support assistant",
    provider: "openai" as const,
    modelId: "gpt-6.3-astra",
    monthlyRequests: 40_000,
    avgInputTokens: 2_800,
    avgOutputTokens: 380,
    taskType: "chat" as const,
    qualityRequirement: "good_enough" as const,
    repeatedPrefixPct: 65,
    batchEligiblePct: 0,
  },
  {
    id: "ex-2",
    label: "Nightly ticket classification",
    provider: "anthropic" as const,
    modelId: "claude-opus-5-5",
    monthlyRequests: 200_000,
    avgInputTokens: 650,
    avgOutputTokens: 60,
    taskType: "classification_extraction" as const,
    qualityRequirement: "cheapest_that_works" as const,
    repeatedPrefixPct: 40,
    batchEligiblePct: 100,
  },
];

export function IllustrativePreviewCard() {
  const [report, setReport] = React.useState<ReportCalculationResult | null>(null);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    apiClient
      .createReport({ lines: ILLUSTRATIVE_WORKLOAD, inputSource: "manual" })
      .then((res) => {
        if (active) setReport(res.calculation);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!report && !failed) {
    return (
      <Card className="bg-surface p-6 sm:p-7 space-y-6">
        <div className="h-6 w-56 rounded bg-surface-elevated animate-pulse" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-20 rounded-xl bg-[#08151f] animate-pulse" />
          <div className="h-20 rounded-xl bg-[#08151f] animate-pulse" />
          <div className="h-20 rounded-xl bg-deep-green animate-pulse" />
        </div>
        <div className="space-y-3">
          <div className="h-6 rounded bg-[#08151f] animate-pulse" />
          <div className="h-6 rounded bg-[#08151f] animate-pulse" />
          <div className="h-6 rounded bg-[#08151f] animate-pulse" />
        </div>
      </Card>
    );
  }

  if (!report) {
    return (
      <Card className="bg-surface p-6 sm:p-7 space-y-3">
        <p className="text-xs font-medium uppercase tracking-[0.1em] text-ink-muted">
          Illustrative Scenario Output
        </p>
        <p className="text-sm text-ink-secondary">
          Live calculation preview requires the TokenPilot API service to be reachable.
          Launch the analyzer once the backend is running to compute deterministic savings.
        </p>
      </Card>
    );
  }

  return (
    <Card className="bg-surface p-6 sm:p-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.1em] text-ink-muted">
            Illustrative Scenario Output
          </p>
          <p className="mt-0.5 text-xs text-ink-muted">
            Not customer data — generated deterministically by TokenPilot API from snapshot{" "}
            <span className="font-mono text-ink-secondary">
              {report.pricingSnapshotTag}
            </span>
          </p>
        </div>
        <Badge tone="emerald">
          {formatPercent(report.savingsPct)} modeled reduction
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-[#08151f] p-4">
          <p className="text-xs text-ink-muted">Current / mo</p>
          <p className="mt-1 font-mono text-xl font-semibold text-ink tabular-nums">
            {formatUsd(report.currentMonthlyUsd)}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-[#08151f] p-4">
          <p className="text-xs text-ink-muted">Optimized / mo</p>
          <p className="mt-1 font-mono text-xl font-semibold text-teal-accent tabular-nums">
            {formatUsd(report.optimizedMonthlyUsd)}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-accent/30 bg-deep-green p-4">
          <p className="text-xs text-emerald-accent/80">Annual savings</p>
          <p className="mt-1 font-mono text-xl font-semibold text-emerald-accent tabular-nums">
            {formatUsd(report.annualSavingsUsd, { decimals: 0 })}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {report.leversSummary.map((lever) => (
          <div key={lever.id} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-ink-secondary">{lever.label}</span>
              <span className="font-mono text-ink tabular-nums">
                {formatUsd(lever.monthlySavingsUsd)} / mo (
                {formatPercent(lever.shareOfTotalSavingsPct, 0)})
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#08151f] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal-accent to-emerald-accent"
                style={{
                  width: `${Math.min(100, Math.max(0, lever.shareOfTotalSavingsPct))}%`,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
