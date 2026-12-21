import { describe, it, expect } from "vitest";
import {
  MODEL_CATALOG,
  PRICING_SNAPSHOT_TAG,
  VERIFIED_DATE,
  findModel,
  getAvailableProviders,
  getDefaultModelForProvider,
  getModelsByProvider,
} from "../src/index.js";

describe("Model Catalog", () => {
  it("exposes snapshot tag and ISO verification date", () => {
    expect(PRICING_SNAPSHOT_TAG).toBe("2026-12-v1");
    expect(VERIFIED_DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("includes all 6 provider categories with unique (provider, modelId) pairs", () => {
    const providers = getAvailableProviders();
    expect(new Set(providers)).toEqual(
      new Set(["openai", "anthropic", "google", "mistral", "deepseek", "together"])
    );

    const keys = MODEL_CATALOG.map((m) => `${m.provider}:${m.modelId}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("looks up models and returns valid default model per provider", () => {
    expect(findModel("openai", "gpt-6.3-astra")?.displayName).toBe("GPT-6.3 Astra");
    expect(findModel("openai", "nonexistent")).toBeUndefined();

    for (const provider of getAvailableProviders()) {
      const models = getModelsByProvider(provider);
      expect(models.length).toBeGreaterThan(0);
      expect(getDefaultModelForProvider(provider).provider).toBe(provider);
    }
  });

  it("has valid non-negative rates and HTTPS official source URLs", () => {
    for (const model of MODEL_CATALOG) {
      expect(model.inputPer1M).toBeGreaterThanOrEqual(0);
      expect(model.outputPer1M).toBeGreaterThanOrEqual(0);
      expect(model.sourceUrl).toMatch(/^https:\/\//);
      expect(model.verifiedAt).toBe(VERIFIED_DATE);
    }
  });
});
