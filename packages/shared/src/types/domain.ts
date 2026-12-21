import type {
  ModelTierClass,
  ProviderId,
  QualityRequirement,
  TaskType,
} from "../constants/labels.js";

/**
 * Capability rank (1 = basic/small, 2 = balanced/mid, 3 = frontier)
 * Used deterministically per (taskType, model) rather than a single global score.
 */
export type TaskCapabilityRank = 1 | 2 | 3;

export interface WorkloadLineInput {
  id: string;
  label: string;
  provider: ProviderId;
  modelId: string;
  monthlyRequests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  repeatedPrefixPct: number;
  batchEligiblePct: number;
}

export interface ModelPricingEntry {
  provider: ProviderId;
  modelId: string;
  displayName: string;
  tierClass: ModelTierClass;
  inputPer1M: number;
  outputPer1M: number;
  /** Explicit surcharge rate for writing a cache entry. Null means no write fee (or unsupported). */
  cacheWritePer1M: number | null;
  /** Discounted read rate for cached input tokens. Null means prompt caching not supported. */
  cacheReadPer1M: number | null;
  /** Rate for 24-hour asynchronous batch input tokens. Null means batch not supported. */
  batchInputPer1M: number | null;
  /** Rate for 24-hour asynchronous batch output tokens. Null means batch not supported. */
  batchOutputPer1M: number | null;
  /** True only when official docs explicitly allow stacking prompt caching and batch discounts. */
  cacheStacksWithBatch: boolean;
  /** Minimum assumed fraction of repeated-prefix input tokens that achieve a cache hit (conservative). */
  cacheHitEfficiency: number;
  /** For write-fee caches, estimated fraction of cached requests that trigger a fresh cache write. */
  cacheWriteMissRate: number;
  cacheNotes: string;
  batchNotes: string;
  currency: "USD";
  unit: "per_1m_tokens";
  sourceUrl: string;
  verifiedAt: string;
  pricingNote: string;
  contextShortLimitTokens?: number;
  taskTiers: Record<TaskType, TaskCapabilityRank>;
  limitations: string;
  isAvailable: boolean;
}

export type OptimizationLeverId =
  | "model_downgrade"
  | "prompt_caching"
  | "batch_processing"
  | "request_routing"
  | "committed_capacity";

export interface OptimizationLeverBreakdown {
  id: OptimizationLeverId;
  label: string;
  monthlySavingsUsd: number;
  spendBeforeUsd: number;
  spendAfterUsd: number;
  applied: boolean;
  explanation: string;
  assumptions: string[];
}

export interface ModelAlternative {
  provider: ProviderId;
  modelId: string;
  displayName: string;
  tierClass: ModelTierClass;
  taskRank: TaskCapabilityRank;
  inputPer1M: number;
  outputPer1M: number;
  supportsCaching: boolean;
  supportsBatch: boolean;
  estimatedMonthlyUsd: number;
  savingsVsCurrentUsd: number;
  savingsVsCurrentPct: number;
  sourceUrl: string;
  verifiedAt: string;
  rationale: string;
}

export interface WorkloadLineResult {
  lineId: string;
  label: string;
  input: WorkloadLineInput;
  currentModel: {
    provider: ProviderId;
    modelId: string;
    displayName: string;
    tierClass: ModelTierClass;
    sourceUrl: string;
    verifiedAt: string;
  };
  recommendedModel: {
    provider: ProviderId;
    modelId: string;
    displayName: string;
    tierClass: ModelTierClass;
    taskRank: TaskCapabilityRank;
    sourceUrl: string;
    verifiedAt: string;
    rationale: string;
  };
  monthlyInputTokens: number;
  monthlyOutputTokens: number;
  currentInputCostUsd: number;
  currentOutputCostUsd: number;
  baselineMonthlyUsd: number;
  optimizedMonthlyUsd: number;
  monthlySavingsUsd: number;
  annualSavingsUsd: number;
  savingsPct: number;
  levers: OptimizationLeverBreakdown[];
  topAlternatives: ModelAlternative[];
  assumptions: string[];
}

export interface ReportCalculationResult {
  pricingSnapshotTag: string;
  currency: "USD";
  calculatedAt: string;
  currentMonthlyUsd: number;
  optimizedMonthlyUsd: number;
  monthlySavingsUsd: number;
  annualSavingsUsd: number;
  savingsPct: number;
  leversSummary: Array<{
    id: OptimizationLeverId;
    label: string;
    monthlySavingsUsd: number;
    shareOfTotalSavingsPct: number;
  }>;
  lines: WorkloadLineResult[];
  assumptions: string[];
  methodologySteps: string[];
  calloutMode: "committed_capacity" | "low_savings" | "standard";
  qualityRequirementSummary: Record<QualityRequirement, number>;
}

export interface StoredPublicReport {
  id: string;
  publicSlug: string;
  isPublic: boolean;
  calculation: ReportCalculationResult;
}
