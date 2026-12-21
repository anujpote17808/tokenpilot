import type { FastifyInstance } from "fastify";
import {
  OWNER_COOKIE_NAME,
  PREVIEW_REPORT_ID,
  createReportRequestSchema,
  reportIdParamSchema,
  shareSlugParamSchema,
  type CreateReportResponse,
} from "@tokenpilot/shared";
import { calculateReport } from "@tokenpilot/cost-engine";
import { isDatabaseConfigured } from "../../config/env.js";
import {
  createPersistedReport,
  getPublicReportBySlug,
  getReportByIdForOwner,
} from "../../database/reports.repository.js";
import { checkRateLimit } from "../../middleware/rate-limit.js";
import { AppError } from "../../utils/errors.js";
import {
  extractClientIp,
  generateSecureToken,
  sanitizePublicLabel,
  sha256Hex,
} from "../../utils/tokens.js";

const MAX_REPORT_BYTES = 64 * 1024;

export async function registerReportRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    "/api/reports",
    { bodyLimit: MAX_REPORT_BYTES },
    async (request, reply) => {
      const ip = extractClientIp(request.headers, request.ip);
      const rl = await checkRateLimit({
        namespace: "create_report",
        identifier: ip,
        maxRequests: 30,
        windowSeconds: 600,
      });

      if (!rl.allowed) {
        reply.header("Retry-After", String(rl.retryAfterSeconds));
        throw new AppError(
          "RATE_LIMITED",
          "Too many report requests. Please try again shortly.",
          429
        );
      }

      const parsed = createReportRequestSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(
          "VALIDATION_ERROR",
          parsed.error.issues[0]?.message ?? "Please review your workload inputs.",
          400,
          parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message }))
        );
      }

      const sanitizedLines = parsed.data.lines.map((line) => ({
        ...line,
        label: sanitizePublicLabel(line.label),
      }));

      let calculation;
      try {
        calculation = calculateReport(sanitizedLines);
      } catch (err) {
        throw new AppError(
          "CALCULATION_ERROR",
          err instanceof Error
            ? err.message
            : "Could not calculate costs for selected models.",
          400
        );
      }

      // Honest stateless fallback when Supabase env vars are not configured
      if (!isDatabaseConfigured()) {
        const body: CreateReportResponse = {
          persisted: false,
          id: PREVIEW_REPORT_ID,
          publicSlug: null,
          calculation,
          notice:
            "Supabase credentials are not configured in this environment. Results are real deterministic calculations, but report saving and public share URLs require database setup.",
        };
        return reply.code(200).send(body);
      }

      const existingCookie = request.cookies[OWNER_COOKIE_NAME];
      const rawSessionToken =
        existingCookie && existingCookie.length >= 24
          ? existingCookie
          : generateSecureToken(32);
      const ownerSessionHash = sha256Hex(rawSessionToken);

      try {
        const saved = await createPersistedReport({
          calculation,
          ownerSessionHash,
          inputSource: parsed.data.inputSource,
        });

        if (!existingCookie || existingCookie !== rawSessionToken) {
          reply.setCookie(OWNER_COOKIE_NAME, rawSessionToken, {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            path: "/",
            maxAge: 60 * 60 * 24 * 30,
          });
        }

        const body: CreateReportResponse = {
          persisted: true,
          id: saved.id,
          publicSlug: saved.publicSlug,
          calculation,
        };
        return reply.code(201).send(body);
      } catch (err) {
        request.log.error({ err, requestId: request.id }, "Failed to persist report");
        throw new AppError(
          "DATABASE_ERROR",
          "Unable to persist the report right now. Please try again.",
          500
        );
      }
    }
  );

  app.get("/api/reports/:id", async (request, reply) => {
    const paramParsed = reportIdParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError("INVALID_ID", "Report identifier is invalid.", 400);
    }

    if (!isDatabaseConfigured()) {
      throw new AppError("DATABASE_NOT_CONFIGURED", "Database is not configured.", 503);
    }

    const cookieToken = request.cookies[OWNER_COOKIE_NAME];
    const ownerSessionHash = cookieToken ? sha256Hex(cookieToken) : undefined;
    const query = request.query as { token?: string };
    const accessToken =
      typeof query?.token === "string" && query.token.length > 0
        ? query.token
        : undefined;

    const result = await getReportByIdForOwner({
      id: paramParsed.data.id,
      ownerSessionHash,
      accessToken,
    });

    if (!result.authorized || !result.report) {
      throw new AppError(
        result.tokenExpired ? "TOKEN_EXPIRED" : "UNAUTHORIZED",
        result.tokenExpired
          ? "This report access link has expired. Run a new analysis or request a fresh link."
          : "You do not have access to this report.",
        result.tokenExpired ? 410 : 403
      );
    }

    return reply.code(200).send(result.report);
  });

  app.get("/api/share/:slug", async (request, reply) => {
    const paramParsed = shareSlugParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError("INVALID_SLUG", "Share link identifier is invalid.", 400);
    }

    if (!isDatabaseConfigured()) {
      throw new AppError("DATABASE_NOT_CONFIGURED", "Database is not configured.", 503);
    }

    const report = await getPublicReportBySlug(paramParsed.data.slug);
    if (!report) {
      throw new AppError("NOT_FOUND", "Shared report was not found.", 404);
    }

    return reply.code(200).send(report);
  });
}
