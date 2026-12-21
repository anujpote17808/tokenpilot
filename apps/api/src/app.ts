import crypto from "node:crypto";
import Fastify, { type FastifyInstance } from "fastify";
import { loadEnvConfig, type ApiEnvConfig } from "./config/env.js";
import { registerErrorHandler } from "./middleware/error-handler.js";
import { registerSecurityPlugins } from "./plugins/security.js";
import { registerHealthRoutes } from "./modules/health/routes.js";
import { registerPricingRoutes } from "./modules/pricing/routes.js";
import { registerIntakeRoutes } from "./modules/intake/routes.js";
import { registerReportRoutes } from "./modules/reports/routes.js";
import { registerLeadRoutes } from "./modules/leads/routes.js";
import { registerAlertRoutes } from "./modules/alerts/routes.js";

export async function buildApp(overrides?: {
  logger?: boolean;
  config?: ApiEnvConfig;
}): Promise<FastifyInstance> {
  const config = overrides?.config ?? loadEnvConfig();

  const app = Fastify({
    logger: overrides?.logger ?? config.nodeEnv !== "test",
    trustProxy: true,
    bodyLimit: 64 * 1024,
    genReqId: (req) => {
      const incoming = req.headers["x-request-id"];
      if (typeof incoming === "string" && /^[a-zA-Z0-9_-]{8,64}$/.test(incoming)) {
        return incoming;
      }
      return crypto.randomUUID();
    },
  });

  await registerSecurityPlugins(app, config);
  registerErrorHandler(app);

  await registerHealthRoutes(app);
  await registerPricingRoutes(app);
  await registerIntakeRoutes(app);
  await registerReportRoutes(app);
  await registerLeadRoutes(app);
  await registerAlertRoutes(app);

  return app;
}
