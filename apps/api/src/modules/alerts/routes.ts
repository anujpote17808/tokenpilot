import type { FastifyInstance } from "fastify";
import { priceAlertRequestSchema, type PriceAlertResponse } from "@tokenpilot/shared";
import { isDatabaseConfigured } from "../../config/env.js";
import { subscribePriceAlert } from "../../database/reports.repository.js";
import { checkRateLimit } from "../../middleware/rate-limit.js";
import { AppError } from "../../utils/errors.js";
import { extractClientIp } from "../../utils/tokens.js";

export async function registerAlertRoutes(app: FastifyInstance): Promise<void> {
  app.post("/api/alerts", async (request, reply) => {
    if (!isDatabaseConfigured()) {
      throw new AppError(
        "DATABASE_NOT_CONFIGURED",
        "Price-change alert subscriptions require Supabase credentials to be configured.",
        503
      );
    }

    const ip = extractClientIp(request.headers, request.ip);
    const rl = await checkRateLimit({
      namespace: "price_alert",
      identifier: ip,
      maxRequests: 10,
      windowSeconds: 600,
    });

    if (!rl.allowed) {
      reply.header("Retry-After", String(rl.retryAfterSeconds));
      throw new AppError(
        "RATE_LIMITED",
        "Too many subscription requests. Please try again later.",
        429
      );
    }

    const parsed = priceAlertRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Please enter a valid email address.",
        400
      );
    }

    try {
      const result = await subscribePriceAlert({
        email: parsed.data.email,
        reportId: parsed.data.reportId,
        watchedProviders: parsed.data.watchedProviders,
      });
      const body: PriceAlertResponse = {
        subscribed: true,
        duplicate: result.duplicate,
      };
      return reply.code(200).send(body);
    } catch (err) {
      request.log.error({ err, requestId: request.id }, "Failed to subscribe price alert");
      throw new AppError(
        "ALERT_FAILED",
        "Could not save your alert subscription right now.",
        500
      );
    }
  });
}
