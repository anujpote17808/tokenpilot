import type { FastifyInstance } from "fastify";
import { intakeRequestSchema } from "@tokenpilot/shared";
import { checkRateLimit } from "../../middleware/rate-limit.js";
import { IntakeError, parseWorkloadWithAI } from "../../services/ai-intake.js";
import { AppError } from "../../utils/errors.js";
import { extractClientIp } from "../../utils/tokens.js";

const MAX_INTAKE_BYTES = 16 * 1024;

export async function registerIntakeRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    "/api/intake",
    { bodyLimit: MAX_INTAKE_BYTES },
    async (request, reply) => {
      const ip = extractClientIp(request.headers, request.ip);
      const rl = await checkRateLimit({
        namespace: "intake",
        identifier: ip,
        maxRequests: 10,
        windowSeconds: 600,
      });

      if (!rl.allowed) {
        reply.header("Retry-After", String(rl.retryAfterSeconds));
        throw new AppError(
          "RATE_LIMITED",
          "Too many AI parsing requests from your network. Please wait or use manual entry.",
          429
        );
      }

      const parsed = intakeRequestSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(
          "VALIDATION_ERROR",
          parsed.error.issues[0]?.message ?? "Invalid workload description.",
          400
        );
      }

      try {
        const result = await parseWorkloadWithAI(parsed.data.description);
        return reply.code(200).send(result);
      } catch (err) {
        if (err instanceof IntakeError) {
          throw new AppError(err.code, err.message, err.httpStatus);
        }
        request.log.error({ err, requestId: request.id }, "AI intake unexpected error");
        throw new AppError(
          "PROVIDER_ERROR",
          "Unexpected error while parsing workload. Please use manual entry.",
          500
        );
      }
    }
  );
}
