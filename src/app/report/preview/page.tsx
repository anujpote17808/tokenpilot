"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PREVIEW_REPORT_STORAGE_KEY } from "@/components/analyzer/workload-analyzer";
import { ReportDashboard } from "@/components/report/report-dashboard";
import type { ReportCalculationResult } from "@/lib/cost-engine/types";

export default function PreviewReportPage() {
  const [payload, setPayload] = React.useState<{
    calculation: ReportCalculationResult;
    notice?: string;
  } | null>(null);
  const [loaded, setLoaded] = React.useState(false);

  React.useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(PREVIEW_REPORT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          calculation: ReportCalculationResult;
          notice?: string;
        };
        if (parsed?.calculation) {
          setPayload(parsed);
        }
      }
    } catch {
      // Ignore corrupt sessionStorage
    } finally {
      setLoaded(true);
    }
  }, []);

  if (!loaded) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="h-64 rounded-2xl border border-line bg-surface animate-pulse" />
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-ink">No preview report found</h1>
        <p className="text-sm text-ink-secondary">
          Run a workload analysis first to inspect deterministic monthly and annual savings.
        </p>
        <Link
          href="/analyze"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-teal-accent px-5 text-sm font-semibold text-[#041215]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Go to Workload Analyzer
        </Link>
      </div>
    );
  }

  return (
    <ReportDashboard
      report={payload.calculation}
      mode="preview"
      reportId="preview"
      persisted={false}
      previewNotice={payload.notice}
    />
  );
}
