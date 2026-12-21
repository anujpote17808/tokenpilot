import type { FastifyInstance } from "fastify";
import {
  OWNER_COOKIE_NAME,
  reportIdParamSchema,
  saveReportRequestSchema,
  type SaveReportResponse,
} from "@tokenpilot/shared";
import { isDatabaseConfigured } from "../../config/env.js";
import {
  getReportByIdForOwner,
  saveLeadAndIssueToken,
} from "../../database/reports.repository.js";
import { checkRateLimit } from "../../middleware/rate-limit.js";
import { sendSavedReportEmail } from "../../services/email.js";
import { AppError } from "../../utils/errors.js";
import { extractClientIp, sha256Hex } from "../../utils/tokens.js";

export async function registerLeadRoutes(app: FastifyInstance): Promise<void> {
  app.post("/api/reports/:id/save", async (request, reply) => {
    const paramParsed = reportIdParamSchema.safeParse(request.params);
    if (!paramParsed.success) {
      throw new AppError("INVALID_ID", "Report identifier is invalid.", 400);
    }

    if (!isDatabaseConfigured()) {
      throw new AppError(
        "DATABASE_NOT_CONFIGURED",
        "Saving reports requires Supabase PostgreSQL credentials to be configured.",
        503
      );
    }

    const ip = extractClientIp(request.headers, request.ip);
    const rl = await checkRateLimit({
      namespace: "save_report",
      identifier: ip,
      maxRequests: 8,
      windowSeconds: 600,
    });

    if (!rl.allowed) {
      reply.header("Retry-After", String(rl.retryAfterSeconds));
      throw new AppError(
        "RATE_LIMITED",
        "Too many save attempts. Please try again later.",
        429
      );
    }

    const parsed = saveReportRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Please check your email details.",
        400
      );
    }

    const cookieToken = request.cookies[OWNER_COOKIE_NAME];
    if (!cookieToken) {
      throw new AppError(
        "UNAUTHORIZED",
        "Report ownership session missing or expired.",
        403
      );
    }

    const reportId = paramParsed.data.id;
    const ownerCheck = await getReportByIdForOwner({
      id: reportId,
      ownerSessionHash: sha256Hex(cookieToken),
    });

    if (!ownerCheck.authorized || !ownerCheck.report) {
      throw new AppError(
        "UNAUTHORIZED",
        "You are not authorized to save this report.",
        403
      );
    }

    try {
      const saved = await saveLeadAndIssueToken({ reportId, payload: parsed.data });
      const origin = (
        process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000"
      ).replace(/\/$/, "");
      const accessUrl = `${origin}/report/${reportId}?token=${encodeURIComponent(saved.rawAccessToken)}`;
      const shareUrl = `${origin}/share/${saved.publicSlug}`;

      const emailResult = await sendSavedReportEmail({
        to: parsed.data.email,
        currentMonthlyUsd: ownerCheck.report.calculation.currentMonthlyUsd,
        optimizedMonthlyUsd: ownerCheck.report.calculation.optimizedMonthlyUsd,
        monthlySavingsUsd: ownerCheck.report.calculation.monthlySavingsUsd,
        annualSavingsUsd: ownerCheck.report.calculation.annualSavingsUsd,
        savingsPct: ownerCheck.report.calculation.savingsPct,
        accessUrl,
        shareUrl,
      });

      const body: SaveReportResponse = {
        saved: true,
        duplicate: saved.duplicate,
        publicSlug: saved.publicSlug,
        shareUrl,
        expiresAt: saved.expiresAt,
        emailSent: emailResult.sent,
        emailStatus: emailResult.sent ? "sent" : emailResult.reason ?? "not_configured",
      };
      return reply.code(200).send(body);
    } catch (err) {
      request.log.error({ err, requestId: request.id }, "Failed to save report lead");
      throw new AppError("SAVE_FAILED", "Could not save report. Please try again.", 500);
    }
  });
}
