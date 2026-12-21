"use client";

import * as React from "react";
import { Sparkles, Loader2, ArrowDownToLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Textarea } from "@/components/ui/field";
import { ApiClientError, apiClient } from "@/services/api-client";
import type { AIIntakeResponse, WorkloadLineInput } from "@tokenpilot/shared";

const EXAMPLE_PROMPT =
  "We operate a customer support assistant using a GPT-class model with 40,000 requests per month, a long repeated system prompt, and a nightly job that classifies 200,000 support tickets.";

export interface AIIntakePanelProps {
  onApplyLines: (
    lines: WorkloadLineInput[],
    inferredByLineId: Record<string, string[]>,
    missingNotes: string[]
  ) => void;
}

export function AIIntakePanel({ onApplyLines }: AIIntakePanelProps) {
  const [description, setDescription] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<{ code?: string; message: string } | null>(null);
  const [parsed, setParsed] = React.useState<AIIntakeResponse | null>(null);

  const charCount = description.length;
  const overLimit = charCount > 2000;

  async function handleParse(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setParsed(null);

    if (description.trim().length < 15) {
      setError({ message: "Please describe your workload in at least 15 characters." });
      return;
    }
    if (overLimit) {
      setError({ message: "Please keep the description under 2,000 characters." });
      return;
    }

    setLoading(true);
    try {
      const data = await apiClient.extractIntake(description.trim());
      if (!Array.isArray(data.lines) || data.lines.length === 0) {
        setError({
          message:
            "AI parsing returned an incomplete response. Please enter your workload manually below.",
        });
        return;
      }
      setParsed(data);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({
          code: err.code,
          message:
            err.message ||
            "AI parsing is unavailable right now. Please enter your workload manually below.",
        });
      } else {
        setError({
          message:
            "Network error reaching the AI parser. Manual workload entry remains available below.",
        });
      }
    } finally {
      setLoading(false);
    }
  }

  function handleApply() {
    if (!parsed) return;
    const inferredMap: Record<string, string[]> = {};
    const missingNotes: string[] = [...parsed.globalMissingInformation];

    const newLines: WorkloadLineInput[] = parsed.lines.map((item, idx) => {
      const id = `ai-${Date.now()}-${idx}`;
      if (item.inferredFields.length > 0) {
        inferredMap[id] = item.inferredFields;
      }
      for (const note of item.missingInformation) {
        missingNotes.push(`${item.label || `Line ${idx + 1}`}: ${note}`);
      }
      return {
        id,
        label: item.label,
        provider: item.provider,
        modelId: item.modelId,
        monthlyRequests: item.monthlyRequests,
        avgInputTokens: item.avgInputTokens,
        avgOutputTokens: item.avgOutputTokens,
        taskType: item.taskType,
        qualityRequirement: item.qualityRequirement,
        repeatedPrefixPct: item.repeatedPrefixPct,
        batchEligiblePct: item.batchEligiblePct,
      };
    });

    onApplyLines(newLines, inferredMap, missingNotes);
    setParsed(null);
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-teal-accent" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink">
              Plain-English AI workload intake (optional)
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Describe your LLM workloads in English. The parser extracts editable JSON lines
            and flags inferred values — it never calculates prices or savings.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setDescription(EXAMPLE_PROMPT);
            setError(null);
          }}
        >
          Use example prompt
        </Button>
      </div>

      <form onSubmit={handleParse} className="space-y-3">
        <div>
          <label htmlFor="ai-intake-input" className="sr-only">
            Describe your AI workload in plain English
          </label>
          <Textarea
            id="ai-intake-input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={EXAMPLE_PROMPT}
            maxLength={2200}
            aria-describedby="ai-intake-meta"
          />
          <div
            id="ai-intake-meta"
            className="mt-1.5 flex items-center justify-between text-[11px] text-ink-muted"
          >
            <span>Do not paste API keys, customer emails, or confidential data.</span>
            <span className={overLimit ? "text-rose-accent font-mono" : "font-mono tabular-nums"}>
              {charCount}/2000
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="secondary" disabled={loading || overLimit}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Parsing workload...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Extract workload lines
              </>
            )}
          </Button>
          <span className="text-xs text-ink-muted">
            Protected by per-IP rate limit and a $5.00/day hard server budget.
          </span>
        </div>
      </form>

      {error ? (
        <Callout
          tone="warning"
          title={
            error.code === "BUDGET_EXHAUSTED"
              ? "Daily AI budget reached"
              : error.code === "MISSING_API_KEY"
                ? "AI intake not configured"
                : "AI parsing unavailable — use manual entry below"
          }
        >
          <p>{error.message}</p>
        </Callout>
      ) : null}

      {parsed ? (
        <Callout tone="success" title={`Extracted ${parsed.lines.length} workload line(s)`}>
          {parsed.summary ? <p className="mb-2 text-ink">{parsed.summary}</p> : null}
          {parsed.globalMissingInformation.length > 0 ? (
            <ul className="mb-3 list-disc pl-4 space-y-1 text-xs text-ink-secondary">
              {parsed.globalMissingInformation.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          ) : null}
          <Button type="button" size="sm" onClick={handleApply}>
            <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />
            Load into editor &amp; review inferred values
          </Button>
        </Callout>
      ) : null}
    </div>
  );
}
