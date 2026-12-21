import { NextRequest, NextResponse } from "next/server";
import { createReportRequestSchema } from "@/lib/schemas/workload";
import { calculateReport } from "@/lib/cost-engine";
import { isDatabaseConfigured } from "@/lib/db/supabase";
import { createPersistedReport } from "@/lib/db/reports";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  OWNER_COOKIE_NAME,
  extractClientIp,
  generateSecureToken,
  sanitizePublicLabel,
  sha256Hex,
} from "@/lib/security/tokens";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 64 * 1024;

export async function POST(req: NextRequest) {
  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json(
      { code: "INPUT_TOO_LARGE", error: "Request body exceeds the 64 KB limit." },
      { status: 413 }
    );
  }

  const ip = extractClientIp(req.headers);
  const rl = await checkRateLimit({
    namespace: "create_report",
    identifier: ip,
    maxRequests: 30,
    windowSeconds: 600,
  });

  if (!rl.allowed) {
    return NextResponse.json(
      { code: "RATE_LIMITED", error: "Too many report requests. Please try again shortly." },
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

  const parsed = createReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        code: "VALIDATION_ERROR",
        error: parsed.error.issues[0]?.message ?? "Please review your workload inputs.",
        issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
      { status: 400 }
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
    return NextResponse.json(
      {
        code: "CALCULATION_ERROR",
        error: err instanceof Error ? err.message : "Could not calculate costs for selected models.",
      },
      { status: 400 }
    );
  }

  // Honest behavior when Supabase is not configured: return real deterministic calculation
  // with persisted: false so UI never fakes database storage.
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        persisted: false,
        id: "preview",
        publicSlug: null,
        calculation,
        notice:
          "Supabase credentials are not configured in this environment. Results are real deterministic calculations, but report saving and public share URLs require database setup.",
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  const existingCookie = req.cookies.get(OWNER_COOKIE_NAME)?.value;
  const rawSessionToken = existingCookie && existingCookie.length >= 24 ? existingCookie : generateSecureToken(32);
  const ownerSessionHash = sha256Hex(rawSessionToken);

  try {
    const saved = await createPersistedReport({
      calculation,
      ownerSessionHash,
      inputSource: parsed.data.inputSource,
    });

    const response = NextResponse.json(
      {
        persisted: true,
        id: saved.id,
        publicSlug: saved.publicSlug,
        calculation,
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );

    if (!existingCookie || existingCookie !== rawSessionToken) {
      response.cookies.set(OWNER_COOKIE_NAME, rawSessionToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return response;
  } catch {
    return NextResponse.json(
      {
        code: "DATABASE_ERROR",
        error: "Unable to persist the report right now. Please try again.",
      },
      { status: 500 }
    );
  }
}
