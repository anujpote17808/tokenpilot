"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Calculator, RotateCcw, Loader2 } from "lucide-react";
import { AIIntakePanel } from "./ai-intake-panel";
import { WorkloadLineCard } from "./workload-line-card";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { findModel } from "@tokenpilot/model-catalog";
import {
  workloadLineInputSchema,
  type WorkloadLineInput,
} from "@tokenpilot/shared";
import { ApiClientError, apiClient } from "@/services/api-client";
import { formatUsd } from "@/lib/utils";

const STORAGE_KEY = "tokenpilot:workloads:v1";
export const PREVIEW_REPORT_STORAGE_KEY = "tokenpilot:preview-report:v1";

function createEmptyLine(idSuffix?: string): WorkloadLineInput {
  return {
    id: idSuffix ?? `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: "",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    monthlyRequests: 40_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 350,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: 40,
    batchEligiblePct: 0,
  };
}

const EXAMPLE_LINES: WorkloadLineInput[] = [
  {
    id: "preset-support",
    label: "Customer support assistant",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    monthlyRequests: 40_000,
    avgInputTokens: 2_800,
    avgOutputTokens: 380,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: 65,
    batchEligiblePct: 0,
  },
  {
    id: "preset-tickets",
    label: "Nightly ticket classification",
    provider: "anthropic",
    modelId: "claude-opus-5-5",
    monthlyRequests: 200_000,
    avgInputTokens: 650,
    avgOutputTokens: 60,
    taskType: "classification_extraction",
    qualityRequirement: "cheapest_that_works",
    repeatedPrefixPct: 40,
    batchEligiblePct: 100,
  },
];

const emptySubscribe = () => () => {};

function readSavedLinesFromStorage(): WorkloadLineInput[] | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const valid = parsed
      .map((item) => workloadLineInputSchema.safeParse(item))
      .filter((r) => r.success)
      .map((r) => r.data);
    return valid.length > 0 ? valid : null;
  } catch {
    return null;
  }
}

export function WorkloadAnalyzer() {
  const router = useRouter();
  const isClient = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [userLines, setUserLines] = React.useState<WorkloadLineInput[] | null>(null);
  const [inputSource, setInputSource] = React.useState<"manual" | "ai_assisted">("manual");
  const [inferredByLineId, setInferredByLineId] = React.useState<Record<string, string[]>>({});
  const [aiNotes, setAiNotes] = React.useState<string[]>([]);
  const [lineErrors, setLineErrors] = React.useState<Record<string, Record<string, string>>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const lineCounterRef = React.useRef(1);

  const lines = React.useMemo<WorkloadLineInput[]>(() => {
    if (userLines) return userLines;
    if (!isClient) return [createEmptyLine("initial-1")];
    return readSavedLinesFromStorage() ?? [createEmptyLine("initial-1")];
  }, [userLines, isClient]);

  const setLines = React.useCallback(
    (updater: WorkloadLineInput[] | ((prev: WorkloadLineInput[]) => WorkloadLineInput[])) => {
      setUserLines((prev) => {
        const base = prev ?? (typeof window !== "undefined" ? readSavedLinesFromStorage() : null) ?? [createEmptyLine("initial-1")];
        return typeof updater === "function" ? updater(base) : updater;
      });
    },
    []
  );

  function nextLineId(prefix = "line"): string {
    lineCounterRef.current += 1;
    return `${prefix}-${lineCounterRef.current}`;
  }

  React.useEffect(() => {
    if (!isClient) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Storage quota errors shouldn't block UX
    }
  }, [lines, isClient]);

  const totalQuickBaseline = React.useMemo(() => {
    return lines.reduce((sum, line) => {
      const model = findModel(line.provider, line.modelId);
      if (!model) return sum;
      const inCost = ((line.monthlyRequests * line.avgInputTokens) / 1_000_000) * model.inputPer1M;
      const outCost =
        ((line.monthlyRequests * line.avgOutputTokens) / 1_000_000) * model.outputPer1M;
      return sum + inCost + outCost;
    }, 0);
  }, [lines]);

  function handleLineChange(updated: WorkloadLineInput) {
    setLines((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
    setLineErrors((prev) => {
      if (!prev[updated.id]) return prev;
      const next = { ...prev };
      delete next[updated.id];
      return next;
    });
  }

  function handleAddLine() {
    if (lines.length >= 15) return;
    setLines((prev) => [...prev, createEmptyLine()]);
  }

  function handleRemoveLine(id: string) {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));
  }

  function handleDuplicateLine(line: WorkloadLineInput) {
    if (lines.length >= 15) return;
    const copy: WorkloadLineInput = {
      ...line,
      id: nextLineId("line"),
      label: line.label ? `${line.label} (copy)` : "",
    };
    setLines((prev) => [...prev, copy]);
  }

  function handleReset() {
    setLines([createEmptyLine()]);
    setInferredByLineId({});
    setAiNotes([]);
    setLineErrors({});
    setSubmitError(null);
    setInputSource("manual");
  }

  function handleLoadExample() {
    setLines(EXAMPLE_LINES.map((l) => ({ ...l, id: `${l.id}-${Date.now().toString(36)}` })));
    setInferredByLineId({});
    setAiNotes([]);
    setLineErrors({});
    setSubmitError(null);
    setInputSource("manual");
  }

  function handleApplyAI(
    newLines: WorkloadLineInput[],
    inferredMap: Record<string, string[]>,
    missingNotes: string[]
  ) {
    setLines(newLines);
    setInferredByLineId(inferredMap);
    setAiNotes(missingNotes);
    setLineErrors({});
    setSubmitError(null);
    setInputSource("ai_assisted");
  }

  async function handleSubmit() {
    setSubmitError(null);
    const nextErrors: Record<string, Record<string, string>> = {};
    let hasError = false;

    for (const line of lines) {
      const check = workloadLineInputSchema.safeParse(line);
      if (!check.success) {
        hasError = true;
        const fieldMap: Record<string, string> = {};
        for (const issue of check.error.issues) {
          const key = String(issue.path[0] ?? "form");
          fieldMap[key] = issue.message;
        }
        nextErrors[line.id] = fieldMap;
      }
    }

    if (hasError) {
      setLineErrors(nextErrors);
      setSubmitError("Please fix the highlighted fields before calculating savings.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiClient.createReport({ lines, inputSource });

      if (!data.calculation && !(data.persisted && data.id)) {
        setSubmitError("Server returned an incomplete report payload. Please try again.");
        return;
      }

      if (data.persisted && data.id) {
        router.push(`/report/${data.id}`);
        return;
      }

      // Honest stateless preview when Supabase env vars are not yet connected
      try {
        window.sessionStorage.setItem(
          PREVIEW_REPORT_STORAGE_KEY,
          JSON.stringify({
            calculation: data.calculation,
            notice: data.notice,
          })
        );
      } catch {
        // Ignore storage error
      }
      router.push("/report/preview");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setSubmitError(err.message || "Unable to calculate report. Please try again.");
      } else {
        setSubmitError("Network error submitting your workload. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <AIIntakePanel onApplyLines={handleApplyAI} />

      {aiNotes.length > 0 ? (
        <Callout tone="info" title="Review inferred & missing details before calculating">
          <ul className="list-disc pl-4 space-y-1 text-xs">
            {aiNotes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </Callout>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="space-y-0.5">
          <h2 className="text-lg font-semibold text-ink">
            Workload lines ({lines.length}/15)
          </h2>
          <p className="text-xs text-ink-muted">
            Inputs autosave locally in your browser so reloading won&apos;t erase your work.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={handleLoadExample}>
            Load illustrative example
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {lines.map((line, index) => (
          <WorkloadLineCard
            key={line.id}
            index={index}
            line={line}
            inferredFields={inferredByLineId[line.id]}
            errors={lineErrors[line.id]}
            canRemove={lines.length > 1}
            onChange={handleLineChange}
            onRemove={() => handleRemoveLine(line.id)}
            onDuplicate={() => handleDuplicateLine(line)}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface-elevated p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={handleAddLine}
            disabled={lines.length >= 15}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add workload line
          </Button>
          <div className="text-xs text-ink-secondary">
            Estimated current spend:{" "}
            <span className="font-mono text-sm font-semibold text-ink tabular-nums">
              {formatUsd(totalQuickBaseline)}/mo
            </span>
          </div>
        </div>

        <Button type="button" size="lg" onClick={handleSubmit} disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Calculating report...
            </>
          ) : (
            <>
              <Calculator className="h-4 w-4" aria-hidden="true" />
              Calculate deterministic savings
            </>
          )}
        </Button>
      </div>

      {submitError ? (
        <Callout tone="error" title="Could not generate report">
          <p>{submitError}</p>
        </Callout>
      ) : null}
    </div>
  );
}
