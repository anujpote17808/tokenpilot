import {
  MODEL_CATALOG,
  PRICING_SNAPSHOT_TAG,
  findModel,
} from "@tokenpilot/model-catalog";
import type {
  ModelAlternative,
  ModelPricingEntry,
  OptimizationLeverBreakdown,
  OptimizationLeverId,
  ReportCalculationResult,
  WorkloadLineResult,
} from "@tokenpilot/shared";
import type {
  QualityRequirement,
  TaskCapabilityRank,
  WorkloadLineInput,
} from "@tokenpilot/shared";
import { QUALITY_REQUIREMENT_LABELS, TASK_TYPE_LABELS } from "@tokenpilot/shared";

/** Conservative fraction of real-time (non-batch) requests eligible for lightweight routing. */
export const ROUTING_REALTIME_SHARE = 0.25;

/** Meterline committed-capacity discount applied strictly to post-lever eligible spend. */
export const COMMITTED_CAPACITY_DISCOUNT = 0.2;

/** Thresholds for report callout banners. */
export const COMMITTED_CAPACITY_CALLOUT_USD = 1000;
export const LOW_SAVINGS_THRESHOLD_USD = 50;

export function getMinTaskRank(requirement: QualityRequirement): TaskCapabilityRank {
  switch (requirement) {
    case "must_stay_frontier":
      return 3;
    case "good_enough":
      return 2;
    case "cheapest_that_works":
      return 1;
  }
}

export function computeStandardMonthlyCost(
  model: ModelPricingEntry,
  totalInputTokens: number,
  totalOutputTokens: number
): { inputCostUsd: number; outputCostUsd: number; totalUsd: number } {
  const inputCostUsd = (totalInputTokens / 1_000_000) * model.inputPer1M;
  const outputCostUsd = (totalOutputTokens / 1_000_000) * model.outputPer1M;
  return {
    inputCostUsd,
    outputCostUsd,
    totalUsd: inputCostUsd + outputCostUsd,
  };
}

function computeCachedSliceCost(
  model: ModelPricingEntry,
  inputTokens: number,
  prefixFrac: number
): { costUsd: number; savingsUsd: number; applied: boolean } {
  const uncachedCost = (inputTokens / 1_000_000) * model.inputPer1M;
  if (
    model.cacheReadPer1M === null ||
    prefixFrac <= 0 ||
    inputTokens <= 0 ||
    model.cacheHitEfficiency <= 0
  ) {
    return { costUsd: uncachedCost, savingsUsd: 0, applied: false };
  }

  const repeatedTokens = inputTokens * prefixFrac;
  const uncachedTailTokens = inputTokens - repeatedTokens;

  const hitTokens = repeatedTokens * model.cacheHitEfficiency;
  const missTokens = repeatedTokens - hitTokens;

  const writeRate = model.cacheWritePer1M ?? model.inputPer1M;
  const repeatedCost =
    (hitTokens / 1_000_000) * model.cacheReadPer1M +
    (missTokens / 1_000_000) * writeRate;
  const tailCost = (uncachedTailTokens / 1_000_000) * model.inputPer1M;

  const totalCachedCost = repeatedCost + tailCost;
  const savingsUsd = Math.max(0, uncachedCost - totalCachedCost);

  if (savingsUsd <= 0) {
    return { costUsd: uncachedCost, savingsUsd: 0, applied: false };
  }

  return { costUsd: totalCachedCost, savingsUsd, applied: true };
}

function buildAlternatives(
  line: WorkloadLineInput,
  currentModel: ModelPricingEntry,
  baselineMonthlyUsd: number,
  totalInputTokens: number,
  totalOutputTokens: number
): ModelAlternative[] {
  const minRank = getMinTaskRank(line.qualityRequirement);
  const eligible = MODEL_CATALOG.filter(
    (m) => m.isAvailable && m.taskTiers[line.taskType] >= minRank
  );

  const scored: ModelAlternative[] = eligible.map((m) => {
    const cost = computeStandardMonthlyCost(m, totalInputTokens, totalOutputTokens).totalUsd;
    const savings = baselineMonthlyUsd - cost;
    const pct = baselineMonthlyUsd > 0 ? (savings / baselineMonthlyUsd) * 100 : 0;
    const rank = m.taskTiers[line.taskType];
    const isSame = m.provider === currentModel.provider && m.modelId === currentModel.modelId;

    return {
      provider: m.provider,
      modelId: m.modelId,
      displayName: m.displayName,
      tierClass: m.tierClass,
      taskRank: rank,
      inputPer1M: m.inputPer1M,
      outputPer1M: m.outputPer1M,
      supportsCaching: m.cacheReadPer1M !== null,
      supportsBatch: m.batchInputPer1M !== null && m.batchOutputPer1M !== null,
      estimatedMonthlyUsd: cost,
      savingsVsCurrentUsd: savings,
      savingsVsCurrentPct: pct,
      sourceUrl: m.sourceUrl,
      verifiedAt: m.verifiedAt,
      rationale: isSame
        ? `Current model. Meets tier ${rank} threshold for ${TASK_TYPE_LABELS[line.taskType]}.`
        : `Tier ${rank} for ${TASK_TYPE_LABELS[line.taskType]}; satisfies "${QUALITY_REQUIREMENT_LABELS[line.qualityRequirement]}". ${m.pricingNote}`,
    };
  });

  scored.sort((a, b) => a.estimatedMonthlyUsd - b.estimatedMonthlyUsd);
  return scored.slice(0, 3);
}

export function calculateWorkloadLine(
  line: WorkloadLineInput,
  catalog: ModelPricingEntry[] = MODEL_CATALOG
): WorkloadLineResult {
  const currentModel =
    catalog.find(
      (m) => m.isAvailable && m.provider === line.provider && m.modelId === line.modelId
    ) ?? findModel(line.provider, line.modelId);

  if (!currentModel) {
    throw new Error(`Unknown or unavailable model: ${line.provider}/${line.modelId}`);
  }

  const totalInputTokens = line.monthlyRequests * line.avgInputTokens;
  const totalOutputTokens = line.monthlyRequests * line.avgOutputTokens;
  const prefixFrac = Math.max(0, Math.min(1, line.repeatedPrefixPct / 100));
  const batchFrac = Math.max(0, Math.min(1, line.batchEligiblePct / 100));
  const realtimeFrac = 1 - batchFrac;

  // -------------------------------------------------------------------------
  // STEP 1: Baseline (current model, standard published rates)
  // -------------------------------------------------------------------------
  const baseline = computeStandardMonthlyCost(
    currentModel,
    totalInputTokens,
    totalOutputTokens
  );
  const baselineMonthlyUsd = baseline.totalUsd;

  // -------------------------------------------------------------------------
  // STEP 2: Eligible Model Selection (Model Downgrade)
  // -------------------------------------------------------------------------
  const minRank = getMinTaskRank(line.qualityRequirement);
  const eligible = catalog.filter(
    (m) => m.isAvailable && m.taskTiers[line.taskType] >= minRank
  );

  let recommendedModel = currentModel;
  let afterDowngradeUsd = baselineMonthlyUsd;

  for (const candidate of eligible) {
    const candidateCost = computeStandardMonthlyCost(
      candidate,
      totalInputTokens,
      totalOutputTokens
    ).totalUsd;
    if (candidateCost < afterDowngradeUsd - 1e-9) {
      recommendedModel = candidate;
      afterDowngradeUsd = candidateCost;
    }
  }

  const downgradeSavings = Math.max(0, baselineMonthlyUsd - afterDowngradeUsd);
  const downgradeApplied =
    recommendedModel.provider !== currentModel.provider ||
    recommendedModel.modelId !== currentModel.modelId;

  const downgradeLever: OptimizationLeverBreakdown = {
    id: "model_downgrade",
    label: "Model right-sizing",
    monthlySavingsUsd: downgradeSavings,
    spendBeforeUsd: baselineMonthlyUsd,
    spendAfterUsd: afterDowngradeUsd,
    applied: downgradeApplied && downgradeSavings > 0,
    explanation: downgradeApplied
      ? `Moves ${TASK_TYPE_LABELS[line.taskType]} traffic from ${currentModel.displayName} to ${recommendedModel.displayName}, the lowest-cost tier-${recommendedModel.taskTiers[line.taskType]}+ model meeting "${QUALITY_REQUIREMENT_LABELS[line.qualityRequirement]}".`
      : currentModel.taskTiers[line.taskType] < minRank
        ? `Retains ${currentModel.displayName} without increasing spend. Note: current model is below tier ${minRank} requested for this task.`
        : `${currentModel.displayName} is already the lowest-cost eligible model meeting "${QUALITY_REQUIREMENT_LABELS[line.qualityRequirement]}" for ${TASK_TYPE_LABELS[line.taskType]}.`,
    assumptions: [
      `Minimum task capability rank: tier ${minRank} of 3 (${QUALITY_REQUIREMENT_LABELS[line.qualityRequirement]}).`,
      `Verified rates dated ${recommendedModel.verifiedAt}.`,
    ],
  };

  // Split recommended model's standard cost cleanly into non-overlapping slices:
  const realtimeInputTokens = totalInputTokens * realtimeFrac;
  const realtimeOutputTokens = totalOutputTokens * realtimeFrac;
  const batchInputTokens = totalInputTokens * batchFrac;
  const batchOutputTokens = totalOutputTokens * batchFrac;

  let realtimeInputCost = (realtimeInputTokens / 1_000_000) * recommendedModel.inputPer1M;
  let realtimeOutputCost = (realtimeOutputTokens / 1_000_000) * recommendedModel.outputPer1M;
  let batchInputCost = (batchInputTokens / 1_000_000) * recommendedModel.inputPer1M;
  let batchOutputCost = (batchOutputTokens / 1_000_000) * recommendedModel.outputPer1M;

  // -------------------------------------------------------------------------
  // STEP 3: Prompt Caching (on selected model; respects provider stacking rule)
  // -------------------------------------------------------------------------
  const spendBeforeCache =
    realtimeInputCost + realtimeOutputCost + batchInputCost + batchOutputCost;

  const realtimeCache = computeCachedSliceCost(
    recommendedModel,
    realtimeInputTokens,
    prefixFrac
  );
  realtimeInputCost = realtimeCache.costUsd;

  let batchCacheSavings = 0;
  let batchCacheApplied = false;
  if (recommendedModel.cacheStacksWithBatch) {
    const batchCache = computeCachedSliceCost(
      recommendedModel,
      batchInputTokens,
      prefixFrac
    );
    batchInputCost = batchCache.costUsd;
    batchCacheSavings = batchCache.savingsUsd;
    batchCacheApplied = batchCache.applied;
  }

  const cacheSavings = realtimeCache.savingsUsd + batchCacheSavings;
  const cacheApplied = realtimeCache.applied || batchCacheApplied;
  const spendAfterCache =
    realtimeInputCost + realtimeOutputCost + batchInputCost + batchOutputCost;

  const cachingLever: OptimizationLeverBreakdown = {
    id: "prompt_caching",
    label: "Prompt caching",
    monthlySavingsUsd: cacheSavings,
    spendBeforeUsd: spendBeforeCache,
    spendAfterUsd: spendAfterCache,
    applied: cacheApplied,
    explanation:
      recommendedModel.cacheReadPer1M === null
        ? `${recommendedModel.displayName} has no verified prompt-cache discount in our catalog; $0 savings assumed.`
        : line.repeatedPrefixPct <= 0
          ? "No repeated input prefix specified (0%), so prompt caching is not applied."
          : cacheApplied
            ? recommendedModel.cacheStacksWithBatch
              ? `Applies ${recommendedModel.displayName} prompt caching across ${line.repeatedPrefixPct}% repeated prefix tokens (hit efficiency ${Math.round(recommendedModel.cacheHitEfficiency * 100)}%) including batch traffic per provider stacking docs.`
              : `Applies ${recommendedModel.displayName} prompt caching strictly to the non-batch (${Math.round(realtimeFrac * 100)}%) slice to avoid stacking unverified discounts.`
            : "Estimated cache write overhead offsets read savings at this prefix level; caching skipped.",
    assumptions: [recommendedModel.cacheNotes],
  };

  // -------------------------------------------------------------------------
  // STEP 4: Batch Processing (24h async SLA, non-double-counted)
  // -------------------------------------------------------------------------
  const spendBeforeBatch = spendAfterCache;
  let batchSavings = 0;
  let batchApplied = false;

  if (
    recommendedModel.batchInputPer1M !== null &&
    recommendedModel.batchOutputPer1M !== null &&
    batchFrac > 0
  ) {
    const batchCostBefore = batchInputCost + batchOutputCost;
    if (recommendedModel.cacheStacksWithBatch) {
      const inputMultiplier =
        recommendedModel.inputPer1M > 0
          ? recommendedModel.batchInputPer1M / recommendedModel.inputPer1M
          : 1;
      const outputMultiplier =
        recommendedModel.outputPer1M > 0
          ? recommendedModel.batchOutputPer1M / recommendedModel.outputPer1M
          : 1;
      batchInputCost *= inputMultiplier;
      batchOutputCost *= outputMultiplier;
    } else {
      batchInputCost = (batchInputTokens / 1_000_000) * recommendedModel.batchInputPer1M;
      batchOutputCost = (batchOutputTokens / 1_000_000) * recommendedModel.batchOutputPer1M;
    }
    const batchCostAfter = batchInputCost + batchOutputCost;
    batchSavings = Math.max(0, batchCostBefore - batchCostAfter);
    batchApplied = batchSavings > 0;
  }

  const spendAfterBatch =
    realtimeInputCost + realtimeOutputCost + batchInputCost + batchOutputCost;

  const batchLever: OptimizationLeverBreakdown = {
    id: "batch_processing",
    label: "Batch processing (24h)",
    monthlySavingsUsd: batchSavings,
    spendBeforeUsd: spendBeforeBatch,
    spendAfterUsd: spendAfterBatch,
    applied: batchApplied,
    explanation:
      recommendedModel.batchInputPer1M === null
        ? `${recommendedModel.displayName} does not publish a 24-hour Batch API rate; $0 batch savings assumed.`
        : line.batchEligiblePct <= 0
          ? "No requests marked eligible for 24-hour batch processing (0%)."
          : batchApplied
            ? `Moves ${line.batchEligiblePct}% of requests to the asynchronous Batch API on ${recommendedModel.displayName}.`
            : "Batch rate does not reduce cost below the current slice.",
    assumptions: [recommendedModel.batchNotes],
  };

  // -------------------------------------------------------------------------
  // STEP 5: Request Routing (conservative share of remaining real-time slice)
  // -------------------------------------------------------------------------
  const spendBeforeRouting = spendAfterBatch;
  let routingSavings = 0;
  let routingApplied = false;
  let routingTargetName = "";

  if (
    line.qualityRequirement !== "must_stay_frontier" &&
    realtimeFrac > 0 &&
    baselineMonthlyUsd > 0
  ) {
    const realtimeCostBefore = realtimeInputCost + realtimeOutputCost;
    const routedRealtimeShareCost = realtimeCostBefore * ROUTING_REALTIME_SHARE;

    // Pick cheapest model with task rank >= 1 (strictly cheaper for that routed slice)
    const routerCandidates = catalog.filter(
      (m) => m.isAvailable && m.taskTiers[line.taskType] >= 1
    );

    let bestRoutedSliceCost = routedRealtimeShareCost;
    for (const candidate of routerCandidates) {
      const candidateSliceInput = realtimeInputTokens * ROUTING_REALTIME_SHARE;
      const candidateSliceOutput = realtimeOutputTokens * ROUTING_REALTIME_SHARE;
      const candCost = computeStandardMonthlyCost(
        candidate,
        candidateSliceInput,
        candidateSliceOutput
      ).totalUsd;

      if (candCost < bestRoutedSliceCost - 1e-9) {
        bestRoutedSliceCost = candCost;
        routingTargetName = candidate.displayName;
      }
    }

    if (routingTargetName) {
      routingSavings = Math.max(0, routedRealtimeShareCost - bestRoutedSliceCost);
      const scaleDown =
        realtimeCostBefore > 0
          ? (realtimeCostBefore - routingSavings) / realtimeCostBefore
          : 1;
      realtimeInputCost *= scaleDown;
      realtimeOutputCost *= scaleDown;
      routingApplied = routingSavings > 0;
    }
  }

  const spendAfterRouting =
    realtimeInputCost + realtimeOutputCost + batchInputCost + batchOutputCost;

  const routingLever: OptimizationLeverBreakdown = {
    id: "request_routing",
    label: "Request routing",
    monthlySavingsUsd: routingSavings,
    spendBeforeUsd: spendBeforeRouting,
    spendAfterUsd: spendAfterRouting,
    applied: routingApplied,
    explanation:
      line.qualityRequirement === "must_stay_frontier"
        ? 'Disabled because quality requirement is set to "Must stay frontier".'
        : realtimeFrac <= 0
          ? "All traffic is already assigned to 24-hour batch processing; no real-time slice remains to route."
          : routingApplied
            ? `Routes a conservative ${Math.round(ROUTING_REALTIME_SHARE * 100)}% share of structurally simple real-time requests to ${routingTargetName}, calculated against post-cache real-time spend.`
            : `${recommendedModel.displayName} is already cheaper than any lower-tier routing target on this post-cache slice.`,
    assumptions: [
      `Conservative routing share: ${Math.round(ROUTING_REALTIME_SHARE * 100)}% of non-batch requests.`,
      "Routing savings are computed strictly on post-cache, post-batch real-time spend (never on baseline).",
    ],
  };

  // -------------------------------------------------------------------------
  // STEP 6: Meterline Committed Capacity (20% off remaining eligible spend)
  // -------------------------------------------------------------------------
  const spendBeforeCommitted = spendAfterRouting;
  const committedSavings = Math.max(0, spendBeforeCommitted * COMMITTED_CAPACITY_DISCOUNT);
  const finalOptimizedUsd = Math.max(0, spendBeforeCommitted - committedSavings);

  const committedLever: OptimizationLeverBreakdown = {
    id: "committed_capacity",
    label: "Meterline committed capacity (20%)",
    monthlySavingsUsd: committedSavings,
    spendBeforeUsd: spendBeforeCommitted,
    spendAfterUsd: finalOptimizedUsd,
    applied: committedSavings > 0,
    explanation:
      committedSavings > 0
        ? "Additional 20% Meterline committed-capacity discount applied strictly to the remaining eligible spend after model right-sizing, caching, batching, and routing."
        : "Zero remaining spend eligible for committed-capacity discounting.",
    assumptions: [
      "Meterline committed capacity is a commercial offering modeled at a flat 20% off post-optimization routed spend.",
      "Requires an annual/monthly volume commitment with Meterline; verify actual contract terms.",
    ],
  };

  const levers = [
    downgradeLever,
    cachingLever,
    batchLever,
    routingLever,
    committedLever,
  ];

  const monthlySavingsUsd = Math.max(0, baselineMonthlyUsd - finalOptimizedUsd);
  const annualSavingsUsd = monthlySavingsUsd * 12;
  const savingsPct =
    baselineMonthlyUsd > 0 ? (monthlySavingsUsd / baselineMonthlyUsd) * 100 : 0;

  return {
    lineId: line.id,
    label: line.label.trim() || `${TASK_TYPE_LABELS[line.taskType]} workload`,
    input: line,
    currentModel: {
      provider: currentModel.provider,
      modelId: currentModel.modelId,
      displayName: currentModel.displayName,
      tierClass: currentModel.tierClass,
      sourceUrl: currentModel.sourceUrl,
      verifiedAt: currentModel.verifiedAt,
    },
    recommendedModel: {
      provider: recommendedModel.provider,
      modelId: recommendedModel.modelId,
      displayName: recommendedModel.displayName,
      tierClass: recommendedModel.tierClass,
      taskRank: recommendedModel.taskTiers[line.taskType],
      sourceUrl: recommendedModel.sourceUrl,
      verifiedAt: recommendedModel.verifiedAt,
      rationale: downgradeLever.explanation,
    },
    monthlyInputTokens: totalInputTokens,
    monthlyOutputTokens: totalOutputTokens,
    currentInputCostUsd: baseline.inputCostUsd,
    currentOutputCostUsd: baseline.outputCostUsd,
    baselineMonthlyUsd,
    optimizedMonthlyUsd: finalOptimizedUsd,
    monthlySavingsUsd,
    annualSavingsUsd,
    savingsPct,
    levers,
    topAlternatives: buildAlternatives(
      line,
      currentModel,
      baselineMonthlyUsd,
      totalInputTokens,
      totalOutputTokens
    ),
    assumptions: [
      recommendedModel.pricingNote,
      recommendedModel.cacheNotes,
      recommendedModel.batchNotes,
    ],
  };
}

export function calculateReport(
  lines: WorkloadLineInput[],
  catalog: ModelPricingEntry[] = MODEL_CATALOG
): ReportCalculationResult {
  const lineResults = lines.map((line) => calculateWorkloadLine(line, catalog));

  const currentMonthlyUsd = lineResults.reduce((sum, l) => sum + l.baselineMonthlyUsd, 0);
  const optimizedMonthlyUsd = lineResults.reduce((sum, l) => sum + l.optimizedMonthlyUsd, 0);
  const monthlySavingsUsd = Math.max(0, currentMonthlyUsd - optimizedMonthlyUsd);
  const annualSavingsUsd = monthlySavingsUsd * 12;
  const savingsPct =
    currentMonthlyUsd > 0 ? (monthlySavingsUsd / currentMonthlyUsd) * 100 : 0;

  const leverTotals = new Map<OptimizationLeverId, { label: string; sum: number }>([
    ["model_downgrade", { label: "Model right-sizing", sum: 0 }],
    ["prompt_caching", { label: "Prompt caching", sum: 0 }],
    ["batch_processing", { label: "Batch processing (24h)", sum: 0 }],
    ["request_routing", { label: "Request routing", sum: 0 }],
    ["committed_capacity", { label: "Meterline committed capacity (20%)", sum: 0 }],
  ]);

  for (const lr of lineResults) {
    for (const lever of lr.levers) {
      const existing = leverTotals.get(lever.id);
      if (existing) {
        existing.sum += lever.monthlySavingsUsd;
      }
    }
  }

  const leversSummary = Array.from(leverTotals.entries()).map(([id, data]) => ({
    id,
    label: data.label,
    monthlySavingsUsd: data.sum,
    shareOfTotalSavingsPct:
      monthlySavingsUsd > 0 ? (data.sum / monthlySavingsUsd) * 100 : 0,
  }));

  const qualityRequirementSummary: Record<QualityRequirement, number> = {
    must_stay_frontier: 0,
    good_enough: 0,
    cheapest_that_works: 0,
  };
  for (const l of lines) {
    qualityRequirementSummary[l.qualityRequirement] += 1;
  }

  let calloutMode: ReportCalculationResult["calloutMode"] = "standard";
  if (monthlySavingsUsd >= COMMITTED_CAPACITY_CALLOUT_USD) {
    calloutMode = "committed_capacity";
  } else if (monthlySavingsUsd < LOW_SAVINGS_THRESHOLD_USD) {
    calloutMode = "low_savings";
  }

  return {
    pricingSnapshotTag: PRICING_SNAPSHOT_TAG,
    currency: "USD",
    calculatedAt: new Date().toISOString(),
    currentMonthlyUsd,
    optimizedMonthlyUsd,
    monthlySavingsUsd,
    annualSavingsUsd,
    savingsPct,
    leversSummary,
    lines: lineResults,
    assumptions: [
      "All calculations are 100% deterministic TypeScript using published official USD per-1M-token rates verified on 2026-12-21.",
      "DeepSeek calculations use Peak window rates conservatively (Off-Peak is 50% lower).",
      "Google Gemini 3.8 Flash uses its introductory rate valid through 2026-12-31 ($1.50/$7.50 per 1M scheduled from 2027-01-01).",
      "Prompt caching and batch discounts are stacked ONLY where official provider docs explicitly confirm stacking (Anthropic Message Batches API). For all other providers, caching applies only to the non-batch slice.",
      "Request routing applies conservatively to 25% of remaining real-time requests and is disabled when quality requirement is 'Must stay frontier'.",
      "Meterline's 20% committed-capacity discount applies strictly to the remaining eligible spend after levers 2–5.",
      "Groq self-serve Llama 3.1/3.3 models were excluded because public per-token rates moved to Enterprise Contact Sales.",
    ],
    methodologySteps: [
      "1. Baseline: Current model input + output cost at standard published per-1M-token rates.",
      "2. Model right-sizing: Select lowest-cost available model meeting the task-specific quality-tier floor.",
      "3. Prompt caching: Apply provider-specific cache read/write rates to repeated prefix tokens.",
      "4. Batch processing: Apply verified 24-hour batch discounts strictly to the eligible slice.",
      "5. Request routing: Route 25% of eligible non-batch traffic to the cheapest tier-1+ model (when permitted).",
      "6. Committed capacity: Apply Meterline's 20% discount to the remaining post-optimization spend.",
    ],
    calloutMode,
    qualityRequirementSummary,
  };
}
