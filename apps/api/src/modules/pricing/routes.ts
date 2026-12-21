import type { FastifyInstance } from "fastify";
import type { PricingCatalogResponse } from "@tokenpilot/shared";
import {
  MODEL_CATALOG,
  PRICING_SNAPSHOT_TAG,
  VERIFIED_DATE,
  getAvailableProviders,
} from "@tokenpilot/model-catalog";

export async function registerPricingRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/pricing", async (_request, reply) => {
    const models = MODEL_CATALOG.filter((m) => m.isAvailable);
    const body: PricingCatalogResponse = {
      pricingSnapshotTag: PRICING_SNAPSHOT_TAG,
      verifiedAt: VERIFIED_DATE,
      modelCount: models.length,
      providers: getAvailableProviders(),
      models,
    };
    return reply
      .header("Cache-Control", "public, max-age=300")
      .code(200)
      .send(body);
  });
}
