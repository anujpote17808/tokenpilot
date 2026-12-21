"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReportCalculationResult } from "@tokenpilot/shared";
import { PREVIEW_REPORT_STORAGE_KEY } from "@/features/analyzer/workload-analyzer";
import { ReportDashboard } from "@/features/report/report-dashboard";

const emptySubscribe = () => () => {};

function readRawPreview(): string | null {
  try {
    return window.sessionStorage.getItem(PREVIEW_REPORT_STORAGE_KEY);
  } catch {
    return null;
  }
}

export default function PreviewReportPage() {
  const hydrated = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const raw = React.useSyncExternalStore(emptySubscribe, readRawPreview, () => null);

  const payload = React.useMemo(() => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as {
        calculation?: ReportCalculationResult;
        notice?: string;
      };
      if (parsed?.calculation) {
        return {
          calculation: parsed.calculation,
          notice: parsed.notice,
        };
      }
      return null;
    } catch {
      return null;
    }
  }, [raw]);

  if (!hydrated) {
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
