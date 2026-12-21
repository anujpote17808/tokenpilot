import { MODEL_CATALOG, PRICING_SNAPSHOT_TAG, VERIFIED_DATE } from "./models";
import type { ModelPricingEntry } from "@/lib/cost-engine/types";
import type { ProviderId } from "@/lib/schemas/workload";

export { MODEL_CATALOG, PRICING_SNAPSHOT_TAG, VERIFIED_DATE };

export function getModelsByProvider(provider: ProviderId): ModelPricingEntry[] {
  return MODEL_CATALOG.filter((m) => m.isAvailable && m.provider === provider);
}

export function findModel(
  provider: ProviderId,
  modelId: string
): ModelPricingEntry | undefined {
  return MODEL_CATALOG.find(
    (m) => m.isAvailable && m.provider === provider && m.modelId === modelId
  );
}

export function getDefaultModelForProvider(provider: ProviderId): ModelPricingEntry {
  const models = getModelsByProvider(provider);
  const first = models[0];
  if (!first) {
    throw new Error(`No available models registered for provider: ${provider}`);
  }
  return first;
}

export function getAvailableProviders(): ProviderId[] {
  return Array.from(new Set(MODEL_CATALOG.filter((m) => m.isAvailable).map((m) => m.provider)));
}
