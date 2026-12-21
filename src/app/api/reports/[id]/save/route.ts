import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { saveReportRequestSchema } from "@/lib/schemas/workload";
import { isDatabaseConfigured } from "@/lib/db/supabase";
import { getReportByIdForOwner, saveLeadAndIssueToken } from "@/lib/db/reports";
import { sendSavedReportEmail } from "@/lib/email/resend";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { OWNER_COOKIE_NAME, extractClientIp, sha256Hex } from "@/lib/security/tokens";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { code: "INVALID_ID", error: "Report identifier is invalid." },
      { status: 400 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        code: "DATABASE_NOT_CONFIGURED",
        error: "Saving reports requires Supabase PostgreSQL credentials to be configured.",
      },
      { status: 503 }
    );
  }

  const ip = extractClientIp(req.headers);
  const rl = await checkRateLimit({
    namespace: "save_report",
    identifier: ip,
    maxRequests: 8,
    windowSeconds: 600,
  });

  if (!rl.allowed) {
    return NextResponse.json(
      { code: "RATE_LIMITED", error: "Too many save attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { code: "INVALID_REQUEST", error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsed = saveReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        code: "VALIDATION_ERROR",
        error: parsed.error.issues[0]?.message ?? "Please check your email details.",
      },
      { status: 400 }
    );
  }

  // Verify caller owns this report via anonymous HttpOnly cookie
  const cookieToken = req.cookies.get(OWNER_COOKIE_NAME)?.value;
  if (!cookieToken) {
    return NextResponse.json(
      { code: "UNAUTHORIZED", error: "Report ownership session missing or expired." },
      { status: 403 }
    );
  }

  const ownerCheck = await getReportByIdForOwner({
    id,
    ownerSessionHash: sha256Hex(cookieToken),
  });
  if (!ownerCheck.authorized || !ownerCheck.report) {
    return NextResponse.json(
      { code: "UNAUTHORIZED", error: "You are not authorized to save this report." },
      { status: 403 }
    );
  }

  try {
    const saved = await saveLeadAndIssueToken({ reportId: id, payload: parsed.data });
    const origin = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || req.nextUrl.origin;
    const accessUrl = `${origin}/report/${id}?token=${encodeURIComponent(saved.rawAccessToken)}`;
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

    return NextResponse.json(
      {
        saved: true,
        duplicate: saved.duplicate,
        publicSlug: saved.publicSlug,
        shareUrl,
        expiresAt: saved.expiresAt,
        emailSent: emailResult.sent,
        emailStatus: emailResult.sent ? "sent" : emailResult.reason ?? "not_configured",
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { code: "SAVE_FAILED", error: "Could not save report. Please try again." },
      { status: 500 }
    );
  }
}
