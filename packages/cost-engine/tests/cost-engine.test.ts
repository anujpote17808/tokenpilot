import { describe, it, expect } from "vitest";
import {
  calculateReport,
  calculateWorkloadLine,
  computeStandardMonthlyCost,
  COMMITTED_CAPACITY_DISCOUNT,
} from "../src/index.js";
import { MODEL_CATALOG, findModel } from "@tokenpilot/model-catalog";
import type { WorkloadLineInput } from "@tokenpilot/shared";

function makeLine(overrides: Partial<WorkloadLineInput> = {}): WorkloadLineInput {
  return {
    id: "test-1",
    label: "Test workload",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    monthlyRequests: 10_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 500,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: 0,
    batchEligiblePct: 0,
    ...overrides,
  };
}

describe("Cost Engine — Deterministic Calculations", () => {
  it("calculates exact input, output, and combined monthly costs", () => {
    const model = findModel("openai", "gpt-6.3-astra")!;
    // 10M input tokens * $8/1M = $80; 5M output tokens * $40/1M = $200
    const res = computeStandardMonthlyCost(model, 10_000_000, 5_000_000);
    expect(res.inputCostUsd).toBeCloseTo(80, 6);
    expect(res.outputCostUsd).toBeCloseTo(200, 6);
    expect(res.totalUsd).toBeCloseTo(280, 6);
  });

  it("enforces zero double-counting invariant across all five levers", () => {
    const result = calculateWorkloadLine(
      makeLine({
        provider: "openai",
        modelId: "gpt-6.3-astra",
        monthlyRequests: 50_000,
        avgInputTokens: 2_500,
        avgOutputTokens: 400,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixPct: 70,
        batchEligiblePct: 40,
      })
    );

    const leverSum = result.levers.reduce((sum, l) => sum + l.monthlySavingsUsd, 0);
    expect(result.baselineMonthlyUsd - leverSum).toBeCloseTo(
      result.optimizedMonthlyUsd,
      6
    );
    expect(result.monthlySavingsUsd).toBeCloseTo(leverSum, 6);
    expect(result.annualSavingsUsd).toBeCloseTo(result.monthlySavingsUsd * 12, 6);
  });

  it("enforces task-specific model eligibility for 'must_stay_frontier'", () => {
    const result = calculateWorkloadLine(
      makeLine({
        provider: "openai",
        modelId: "gpt-6.3-astra",
        taskType: "code_generation",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixPct: 50,
        batchEligiblePct: 0,
      })
    );

    // Must recommend a tier-3 model for code_generation
    expect(result.recommendedModel.taskRank).toBe(3);

    // Request routing MUST be disabled when quality is must_stay_frontier
    const routing = result.levers.find((l) => l.id === "request_routing")!;
    expect(routing.applied).toBe(false);
    expect(routing.monthlySavingsUsd).toBe(0);
  });

  it("allows lower-tier models when quality is 'cheapest_that_works'", () => {
    const result = calculateWorkloadLine(
      makeLine({
        provider: "anthropic",
        modelId: "claude-opus-5-5",
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        monthlyRequests: 100_000,
        avgInputTokens: 500,
        avgOutputTokens: 50,
      })
    );

    expect(result.recommendedModel.tierClass).not.toBe("flagship");
    expect(result.monthlySavingsUsd).toBeGreaterThan(0);
    expect(result.topAlternatives.length).toBeLessThanOrEqual(3);
  });

  it("does NOT stack caching and batch discounts on non-stacking providers (OpenAI)", () => {
    const line = makeLine({
      provider: "openai",
      modelId: "gpt-6.2-sol",
      monthlyRequests: 100_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 100,
      taskType: "chat",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixPct: 80,
      batchEligiblePct: 100, // 100% batch => 0% real-time slice
    });
    // Force single-model catalog so recommendation stays on gpt-6.2-sol
    const soloCatalog = [findModel("openai", "gpt-6.2-sol")!];
    const result = calculateWorkloadLine(line, soloCatalog);

    const caching = result.levers.find((l) => l.id === "prompt_caching")!;
    const batch = result.levers.find((l) => l.id === "batch_processing")!;

    // Non-stacking provider with 100% batch leaves 0% real-time tokens for caching
    expect(caching.applied).toBe(false);
    expect(caching.monthlySavingsUsd).toBe(0);
    expect(batch.applied).toBe(true);
    expect(batch.monthlySavingsUsd).toBeCloseTo(result.baselineMonthlyUsd * 0.5, 6);
  });

  it("stacks caching and 50% batch multiplier for Anthropic where officially confirmed", () => {
    const haiku = findModel("anthropic", "claude-haiku-5-5")!;
    const line = makeLine({
      provider: "anthropic",
      modelId: "claude-haiku-5-5",
      monthlyRequests: 100_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 100,
      taskType: "classification_extraction",
      qualityRequirement: "good_enough",
      repeatedPrefixPct: 80,
      batchEligiblePct: 100,
    });
    const result = calculateWorkloadLine(line, [haiku]);
    const caching = result.levers.find((l) => l.id === "prompt_caching")!;
    const batch = result.levers.find((l) => l.id === "batch_processing")!;
    expect(caching.applied).toBe(true);
    expect(batch.applied).toBe(true);
    const leverSum = result.levers.reduce((sum, l) => sum + l.monthlySavingsUsd, 0);
    expect(result.baselineMonthlyUsd - leverSum).toBeCloseTo(
      result.optimizedMonthlyUsd,
      6
    );
  });

  it("skips batch savings when provider has no 24h Batch API SKU (DeepSeek)", () => {
    const ds = findModel("deepseek", "deepseek-flash")!;
    const result = calculateWorkloadLine(
      makeLine({
        provider: "deepseek",
        modelId: "deepseek-flash",
        monthlyRequests: 20_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        batchEligiblePct: 100,
      }),
      [ds]
    );
    const batch = result.levers.find((l) => l.id === "batch_processing")!;
    expect(batch.applied).toBe(false);
    expect(batch.monthlySavingsUsd).toBe(0);
  });

  it("applies Meterline 20% committed-capacity discount strictly on post-lever spend", () => {
    const result = calculateWorkloadLine(
      makeLine({
        provider: "openai",
        modelId: "gpt-6.3-astra",
        monthlyRequests: 20_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 400,
        repeatedPrefixPct: 50,
        batchEligiblePct: 25,
      })
    );
    const committed = result.levers.find((l) => l.id === "committed_capacity")!;
    expect(committed.monthlySavingsUsd).toBeCloseTo(
      committed.spendBeforeUsd * COMMITTED_CAPACITY_DISCOUNT,
      6
    );
    expect(committed.spendBeforeUsd).toBeLessThan(result.baselineMonthlyUsd);
    expect(committed.spendAfterUsd).toBeCloseTo(result.optimizedMonthlyUsd, 6);
  });

  it("handles zero-usage edge case gracefully with no NaN values", () => {
    const report = calculateReport([
      makeLine({ monthlyRequests: 0, avgInputTokens: 0, avgOutputTokens: 0 }),
    ]);
    expect(report.currentMonthlyUsd).toBe(0);
    expect(report.optimizedMonthlyUsd).toBe(0);
    expect(report.monthlySavingsUsd).toBe(0);
    expect(report.annualSavingsUsd).toBe(0);
    expect(report.savingsPct).toBe(0);
    expect(report.calloutMode).toBe("low_savings");
    expect(Number.isNaN(report.savingsPct)).toBe(false);
  });

  it("sets committed_capacity callout when monthly savings exceed $1,000", () => {
    const report = calculateReport([
      makeLine({
        provider: "openai",
        modelId: "gpt-6.3-astra",
        monthlyRequests: 100_000,
        avgInputTokens: 3_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixPct: 60,
        batchEligiblePct: 0,
      }),
    ]);
    expect(report.monthlySavingsUsd).toBeGreaterThan(1000);
    expect(report.calloutMode).toBe("committed_capacity");
  });

  it("never silently increases spend when user is on a smaller model than requested tier", () => {
    const result = calculateWorkloadLine(
      makeLine({
        provider: "together",
        modelId: "meta-llama/llama-3.1-8b-instruct-turbo",
        taskType: "code_generation",
        qualityRequirement: "must_stay_frontier",
        monthlyRequests: 10_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 200,
      })
    );
    expect(result.recommendedModel.modelId).toBe("meta-llama/llama-3.1-8b-instruct-turbo");
    expect(result.levers[0]?.monthlySavingsUsd).toBe(0);
    expect(result.optimizedMonthlyUsd).toBeLessThanOrEqual(result.baselineMonthlyUsd);
  });

  it("includes all 6 required provider categories with verified source URLs", () => {
    const providers = new Set(MODEL_CATALOG.map((m) => m.provider));
    expect(providers).toEqual(
      new Set(["openai", "anthropic", "google", "mistral", "deepseek", "together"])
    );
    for (const model of MODEL_CATALOG) {
      expect(model.sourceUrl).toMatch(/^https:\/\//);
      expect(model.verifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(model.currency).toBe("USD");
      expect(model.unit).toBe("per_1m_tokens");
    }
  });
});
