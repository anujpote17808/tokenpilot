import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  IntakeError,
  parseWorkloadWithAI,
  resetLocalBudgetForTests,
  validateAndNormalizeAIJson,
} from "@/lib/ai/intake";

const VALID_AI_PAYLOAD = JSON.stringify({
  summary: "Support chat and nightly classification job.",
  globalMissingInformation: ["Average output token counts were inferred."],
  lines: [
    {
      label: "Support assistant",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      monthlyRequests: 40000,
      avgInputTokens: 2500,
      avgOutputTokens: 350,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixPct: 60,
      batchEligiblePct: 0,
      inferredFields: ["avgInputTokens", "avgOutputTokens"],
      missingInformation: ["Assumed 2,500 input tokens per request."],
    },
  ],
});

describe("AI Intake — Validation, Errors & $5/day Budget Guard", () => {
  beforeEach(() => {
    resetLocalBudgetForTests();
    vi.unstubAllEnvs();
  });

  it("parses valid structured JSON (including stripped markdown fences)", () => {
    const fenced = "```json\n" + VALID_AI_PAYLOAD + "\n```";
    const result = validateAndNormalizeAIJson(fenced);
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]?.provider).toBe("openai");
    expect(result.lines[0]?.inferredFields).toContain("avgInputTokens");
  });

  it("rejects malformed JSON with INVALID_JSON", () => {
    expect(() => validateAndNormalizeAIJson("{not valid json")).toThrowError(IntakeError);
    try {
      validateAndNormalizeAIJson("{not valid json");
    } catch (err) {
      expect((err as IntakeError).code).toBe("INVALID_JSON");
    }
  });

  it("rejects schema mismatch and missing required fields with SCHEMA_MISMATCH", () => {
    const badSchema = JSON.stringify({
      lines: [
        {
          provider: "openai",
          // missing modelId, monthlyRequests, etc.
          taskType: "invalid_task",
        },
      ],
    });
    try {
      validateAndNormalizeAIJson(badSchema);
      expect.unreachable("Should have thrown SCHEMA_MISMATCH");
    } catch (err) {
      expect(err).toBeInstanceOf(IntakeError);
      expect((err as IntakeError).code).toBe("SCHEMA_MISMATCH");
    }
  });

  it("substitutes unknown modelId safely and flags it as inferred", () => {
    const unknownModel = JSON.stringify({
      summary: "Test",
      lines: [
        {
          label: "Legacy bot",
          provider: "openai",
          modelId: "gpt-nonexistent-999",
          monthlyRequests: 1000,
          avgInputTokens: 500,
          avgOutputTokens: 200,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixPct: 0,
          batchEligiblePct: 0,
          inferredFields: [],
          missingInformation: [],
        },
      ],
    });
    const res = validateAndNormalizeAIJson(unknownModel);
    expect(res.lines[0]?.modelId).not.toBe("gpt-nonexistent-999");
    expect(res.lines[0]?.inferredFields).toContain("modelId");
    expect(res.lines[0]?.missingInformation.length).toBeGreaterThan(0);
  });

  it("throws MISSING_API_KEY when no server key is configured", async () => {
    vi.stubEnv("AI_PROVIDER", "openai");
    vi.stubEnv("OPENAI_API_KEY", "");
    await expect(
      parseWorkloadWithAI("We run 10,000 requests per month on a GPT-class model.")
    ).rejects.toMatchObject({ code: "MISSING_API_KEY", httpStatus: 503 });
  });

  it("propagates timeout errors gracefully with PROVIDER_TIMEOUT", async () => {
    await expect(
      parseWorkloadWithAI("We run 10,000 requests per month.", async () => {
        throw new IntakeError("PROVIDER_TIMEOUT", "Timed out", 504);
      })
    ).rejects.toMatchObject({ code: "PROVIDER_TIMEOUT", httpStatus: 504 });
  });

  it("enforces hard server-side daily budget cap and rejects once exhausted", async () => {
    vi.stubEnv("AI_DAILY_BUDGET_USD", "0.04"); // allows 1 call ($0.025 reservation), rejects 2nd
    const first = await parseWorkloadWithAI(
      "Support bot with 40k requests monthly.",
      async () => ({
        rawText: VALID_AI_PAYLOAD,
        estimatedActualUsd: 0.025,
      })
    );
    expect(first.lines).toHaveLength(1);

    await expect(
      parseWorkloadWithAI("Another request exceeding budget.", async () => ({
        rawText: VALID_AI_PAYLOAD,
        estimatedActualUsd: 0.025,
      }))
    ).rejects.toMatchObject({ code: "BUDGET_EXHAUSTED", httpStatus: 429 });
  });
});
