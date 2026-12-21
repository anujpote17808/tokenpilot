"use client";

import * as React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import type { OptimizationLeverId, ReportCalculationResult } from "@tokenpilot/shared";
import { formatUsd } from "@/lib/utils";

const LEVER_COLORS: Record<OptimizationLeverId, string> = {
  model_downgrade: "#2DD4BF",
  prompt_caching: "#10B981",
  batch_processing: "#0EA5E9",
  request_routing: "#84CC16",
  committed_capacity: "#34D399",
};

const SHORT_LABELS: Record<OptimizationLeverId, string> = {
  model_downgrade: "Right-sizing",
  prompt_caching: "Caching",
  batch_processing: "Batch (24h)",
  request_routing: "Routing",
  committed_capacity: "Committed 20%",
};

const emptySubscribe = () => () => {};

export function SavingsChart({ report }: { report: ReportCalculationResult }) {
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const leverData = report.leversSummary.map((l) => ({
    name: SHORT_LABELS[l.id],
    fullLabel: l.label,
    savings: Number(l.monthlySavingsUsd.toFixed(2)),
    color: LEVER_COLORS[l.id],
  }));

  const spendCompareData = [
    { name: "Current / mo", spend: Number(report.currentMonthlyUsd.toFixed(2)), color: "#4B6570" },
    { name: "Optimized / mo", spend: Number(report.optimizedMonthlyUsd.toFixed(2)), color: "#2DD4BF" },
  ];

  if (!mounted) {
    return (
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 h-[280px] rounded-2xl border border-line bg-surface animate-pulse" />
        <div className="lg:col-span-5 h-[280px] rounded-2xl border border-line bg-surface animate-pulse" />
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="lg:col-span-7 rounded-2xl border border-line bg-surface p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-ink">
            Monthly savings by optimization lever
          </h3>
          <p className="text-xs text-ink-muted">
            Sequential non-double-counted contribution (USD / month)
          </p>
        </div>
        <div className="h-[240px] w-full" aria-label="Savings contribution bar chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={leverData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid stroke="rgba(148,179,190,0.08)" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: "#9BB2B9", fontSize: 11 }}
                axisLine={{ stroke: "rgba(148,179,190,0.16)" }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => formatUsd(Number(v), { compact: true, decimals: 0 })}
                tick={{ fill: "#6B848C", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={60}
              />
              <Tooltip
                cursor={{ fill: "rgba(255,255,255,0.03)" }}
                contentStyle={{
                  backgroundColor: "#0C1B24",
                  border: "1px solid rgba(45,212,191,0.3)",
                  borderRadius: "10px",
                  fontSize: "12px",
                  color: "#ECF4F5",
                }}
                formatter={(value) => [formatUsd(Number(value ?? 0)), "Savings / mo"]}
              />
              <Bar dataKey="savings" radius={[6, 6, 0, 0]} maxBarSize={56}>
                {leverData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="lg:col-span-5 rounded-2xl border border-line bg-surface p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-ink">
            Baseline vs. optimized spend
          </h3>
          <p className="text-xs text-ink-muted">
            Combined monthly total across all workload lines
          </p>
        </div>
        <div className="h-[240px] w-full" aria-label="Baseline versus optimized spend chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={spendCompareData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid stroke="rgba(148,179,190,0.08)" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: "#9BB2B9", fontSize: 11 }}
                axisLine={{ stroke: "rgba(148,179,190,0.16)" }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => formatUsd(Number(v), { compact: true, decimals: 0 })}
                tick={{ fill: "#6B848C", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={60}
              />
              <Tooltip
                cursor={{ fill: "rgba(255,255,255,0.03)" }}
                contentStyle={{
                  backgroundColor: "#0C1B24",
                  border: "1px solid rgba(45,212,191,0.3)",
                  borderRadius: "10px",
                  fontSize: "12px",
                  color: "#ECF4F5",
                }}
                formatter={(value) => [formatUsd(Number(value ?? 0)), "Spend / mo"]}
              />
              <Bar dataKey="spend" radius={[6, 6, 0, 0]} maxBarSize={72}>
                {spendCompareData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
