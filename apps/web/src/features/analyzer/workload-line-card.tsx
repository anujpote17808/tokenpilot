"use client";

import { Copy, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/field";
import { getDefaultModelForProvider, getModelsByProvider } from "@tokenpilot/model-catalog";
import {
  PROVIDER_IDS,
  PROVIDER_LABELS,
  QUALITY_REQUIREMENTS,
  QUALITY_REQUIREMENT_HELP,
  QUALITY_REQUIREMENT_LABELS,
  TASK_TYPES,
  TASK_TYPE_LABELS,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
  type WorkloadLineInput,
} from "@tokenpilot/shared";
import { formatUsd } from "@/lib/utils";

export interface WorkloadLineCardProps {
  index: number;
  line: WorkloadLineInput;
  inferredFields?: string[];
  errors?: Record<string, string>;
  canRemove: boolean;
  onChange: (updated: WorkloadLineInput) => void;
  onRemove: () => void;
  onDuplicate: () => void;
}

export function WorkloadLineCard({
  index,
  line,
  inferredFields = [],
  errors = {},
  canRemove,
  onChange,
  onRemove,
  onDuplicate,
}: WorkloadLineCardProps) {
  const models = getModelsByProvider(line.provider);
  const selectedModel = models.find((m) => m.modelId === line.modelId) ?? models[0];
  const monthlyInputM = (line.monthlyRequests * line.avgInputTokens) / 1_000_000;
  const monthlyOutputM = (line.monthlyRequests * line.avgOutputTokens) / 1_000_000;
  const quickEstimate = selectedModel
    ? monthlyInputM * selectedModel.inputPer1M + monthlyOutputM * selectedModel.outputPer1M
    : 0;

  const isInferred = (field: string) => inferredFields.includes(field);

  function handleProviderChange(nextProvider: ProviderId) {
    const defaultModel = getDefaultModelForProvider(nextProvider);
    onChange({
      ...line,
      provider: nextProvider,
      modelId: defaultModel.modelId,
    });
  }

  function updateNumber(
    field:
      | "monthlyRequests"
      | "avgInputTokens"
      | "avgOutputTokens"
      | "repeatedPrefixPct"
      | "batchEligiblePct",
    raw: string
  ) {
    const parsed = raw === "" ? 0 : Number(raw);
    onChange({
      ...line,
      [field]: Number.isFinite(parsed) ? parsed : 0,
    });
  }

  const baseId = `line-${line.id}`;

  return (
    <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-teal-accent/25 bg-deep-green font-mono text-xs font-semibold text-teal-accent">
            {String(index + 1).padStart(2, "0")}
          </span>
          <input
            aria-label={`Workload line ${index + 1} label`}
            value={line.label}
            onChange={(e) => onChange({ ...line, label: e.target.value })}
            placeholder={`Workload line ${index + 1} (e.g., Support assistant)`}
            maxLength={80}
            className="w-60 sm:w-72 rounded-md bg-transparent px-2 py-1 text-sm font-semibold text-ink placeholder:text-ink-muted focus:bg-[#08151e] focus:outline-none focus:ring-1 focus:ring-teal-accent/50"
          />
          {inferredFields.length > 0 ? (
            <Badge tone="amber">Contains AI-inferred fields</Badge>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <span className="mr-2 hidden font-mono text-xs text-ink-muted sm:inline tabular-nums">
            Est. baseline: <strong className="text-ink">{formatUsd(quickEstimate)}/mo</strong>
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onDuplicate}
            aria-label={`Duplicate workload line ${index + 1}`}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Duplicate</span>
          </Button>
          {canRemove ? (
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={onRemove}
              aria-label={`Remove workload line ${index + 1}`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Remove</span>
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <Label htmlFor={`${baseId}-provider`}>
            Provider {isInferred("provider") ? <span className="text-amber-accent">· inferred</span> : null}
          </Label>
          <Select
            id={`${baseId}-provider`}
            value={line.provider}
            onChange={(e) => handleProviderChange(e.target.value as ProviderId)}
          >
            {PROVIDER_IDS.map((pid) => (
              <option key={pid} value={pid}>
                {PROVIDER_LABELS[pid]}
              </option>
            ))}
          </Select>
        </div>

        <div className="sm:col-span-1 lg:col-span-2">
          <Label htmlFor={`${baseId}-model`}>
            Model {isInferred("modelId") ? <span className="text-amber-accent">· inferred</span> : null}
          </Label>
          <Select
            id={`${baseId}-model`}
            value={line.modelId}
            onChange={(e) => onChange({ ...line, modelId: e.target.value })}
          >
            {models.map((m) => (
              <option key={m.modelId} value={m.modelId}>
                {m.displayName} ({m.tierClass}) — ${m.inputPer1M.toFixed(2)} in / $
                {m.outputPer1M.toFixed(2)} out per 1M
              </option>
            ))}
          </Select>
          {selectedModel ? (
            <p className="mt-1 text-[11px] text-ink-muted">
              {selectedModel.cacheReadPer1M !== null
                ? `Caching: $${selectedModel.cacheReadPer1M}/1M read`
                : "No verified cache discount"}
              {" · "}
              {selectedModel.batchInputPer1M !== null
                ? "24h Batch API supported"
                : "No 24h Batch API"}
            </p>
          ) : null}
        </div>

        <div>
          <Label htmlFor={`${baseId}-requests`}>
            Monthly requests{" "}
            {isInferred("monthlyRequests") ? <span className="text-amber-accent">· inferred</span> : null}
          </Label>
          <Input
            id={`${baseId}-requests`}
            type="number"
            min={0}
            max={100_000_000}
            step={100}
            value={line.monthlyRequests}
            onChange={(e) => updateNumber("monthlyRequests", e.target.value)}
            className="font-mono tabular-nums"
          />
          {errors.monthlyRequests ? (
            <p className="mt-1 text-xs text-rose-accent">{errors.monthlyRequests}</p>
          ) : null}
        </div>

        <div>
          <Label htmlFor={`${baseId}-in-tokens`}>
            Avg. input tokens / req{" "}
            {isInferred("avgInputTokens") ? <span className="text-amber-accent">· inferred</span> : null}
          </Label>
          <Input
            id={`${baseId}-in-tokens`}
            type="number"
            min={0}
            max={200_000}
            step={50}
            value={line.avgInputTokens}
            onChange={(e) => updateNumber("avgInputTokens", e.target.value)}
            className="font-mono tabular-nums"
          />
          {errors.avgInputTokens ? (
            <p className="mt-1 text-xs text-rose-accent">{errors.avgInputTokens}</p>
          ) : null}
        </div>

        <div>
          <Label htmlFor={`${baseId}-out-tokens`}>
            Avg. output tokens / req{" "}
            {isInferred("avgOutputTokens") ? <span className="text-amber-accent">· inferred</span> : null}
          </Label>
          <Input
            id={`${baseId}-out-tokens`}
            type="number"
            min={0}
            max={100_000}
            step={50}
            value={line.avgOutputTokens}
            onChange={(e) => updateNumber("avgOutputTokens", e.target.value)}
            className="font-mono tabular-nums"
          />
          {errors.avgOutputTokens ? (
            <p className="mt-1 text-xs text-rose-accent">{errors.avgOutputTokens}</p>
          ) : null}
        </div>

        <div>
          <Label htmlFor={`${baseId}-task`}>
            Task type{" "}
            {isInferred("taskType") ? <span className="text-amber-accent">· inferred</span> : null}
          </Label>
          <Select
            id={`${baseId}-task`}
            value={line.taskType}
            onChange={(e) => onChange({ ...line, taskType: e.target.value as TaskType })}
          >
            {TASK_TYPES.map((t) => (
              <option key={t} value={t}>
                {TASK_TYPE_LABELS[t]}
              </option>
            ))}
          </Select>
        </div>

        <div className="sm:col-span-2">
          <Label htmlFor={`${baseId}-quality`}>
            Quality requirement{" "}
            {isInferred("qualityRequirement") ? <span className="text-amber-accent">· inferred</span> : null}
          </Label>
          <Select
            id={`${baseId}-quality`}
            value={line.qualityRequirement}
            onChange={(e) =>
              onChange({ ...line, qualityRequirement: e.target.value as QualityRequirement })
            }
          >
            {QUALITY_REQUIREMENTS.map((q) => (
              <option key={q} value={q}>
                {QUALITY_REQUIREMENT_LABELS[q]}
              </option>
            ))}
          </Select>
          <p className="mt-1 text-[11px] text-ink-muted">
            {QUALITY_REQUIREMENT_HELP[line.qualityRequirement]}
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <Label htmlFor={`${baseId}-prefix`} className="mb-0">
              Repeated input prefix (%){" "}
              {isInferred("repeatedPrefixPct") ? (
                <span className="text-amber-accent">· inferred</span>
              ) : null}
            </Label>
            <span className="font-mono text-xs text-teal-accent tabular-nums">
              {line.repeatedPrefixPct}%
            </span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={line.repeatedPrefixPct}
              onChange={(e) => updateNumber("repeatedPrefixPct", e.target.value)}
              aria-label={`Repeated input prefix percentage for line ${index + 1}`}
              className="flex-1 accent-[#2dd4bf]"
            />
            <Input
              id={`${baseId}-prefix`}
              type="number"
              min={0}
              max={100}
              value={line.repeatedPrefixPct}
              onChange={(e) => updateNumber("repeatedPrefixPct", e.target.value)}
              className="w-20 font-mono tabular-nums"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <Label htmlFor={`${baseId}-batch`} className="mb-0">
              24h batch-eligible (%){" "}
              {isInferred("batchEligiblePct") ? (
                <span className="text-amber-accent">· inferred</span>
              ) : null}
            </Label>
            <span className="font-mono text-xs text-emerald-accent tabular-nums">
              {line.batchEligiblePct}%
            </span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={line.batchEligiblePct}
              onChange={(e) => updateNumber("batchEligiblePct", e.target.value)}
              aria-label={`24-hour batch-eligible percentage for line ${index + 1}`}
              className="flex-1 accent-[#10b981]"
            />
            <Input
              id={`${baseId}-batch`}
              type="number"
              min={0}
              max={100}
              value={line.batchEligiblePct}
              onChange={(e) => updateNumber("batchEligiblePct", e.target.value)}
              className="w-20 font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="flex items-end justify-end sm:hidden">
          <p className="font-mono text-xs text-ink-muted tabular-nums">
            Est. baseline: <strong className="text-ink">{formatUsd(quickEstimate)}/mo</strong>
          </p>
        </div>
      </div>
    </div>
  );
}
