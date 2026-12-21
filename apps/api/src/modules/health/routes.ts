import type { FastifyInstance } from "fastify";
import type { HealthResponse, ReadinessResponse } from "@tokenpilot/shared";
import { MODEL_CATALOG } from "@tokenpilot/model-catalog";
import {
  getAIProviderConfig,
  isDatabaseConfigured,
  isEmailConfigured,
} from "../../config/env.js";

export async function registerHealthRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/health", async (_request, reply) => {
    const ai = getAIProviderConfig();
    const body: HealthResponse = {
      status: "ok",
      service: "tokenpilot-api",
      timestamp: new Date().toISOString(),
      capabilities: {
        database: isDatabaseConfigured() ? "configured" : "missing_env",
        aiIntake: ai.apiKey ? "configured" : "missing_env",
        email: isEmailConfigured() ? "configured" : "missing_env",
      },
    };
    return reply.code(200).send(body);
  });

  app.get("/api/ready", async (_request, reply) => {
    const ai = getAIProviderConfig();
    const modelCount = MODEL_CATALOG.filter((m) => m.isAvailable).length;
    const catalogLoaded = modelCount > 0;
    const body: ReadinessResponse = {
      status: catalogLoaded ? "ready" : "degraded",
      service: "tokenpilot-api",
      timestamp: new Date().toISOString(),
      checks: {
        catalogLoaded,
        modelCount,
        database: isDatabaseConfigured() ? "configured" : "missing_env",
        aiIntake: ai.apiKey ? "configured" : "missing_env",
        email: isEmailConfigured() ? "configured" : "missing_env",
      },
    };
    return reply.code(catalogLoaded ? 200 : 503).send(body);
  });
}
