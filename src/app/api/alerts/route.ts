import { NextRequest, NextResponse } from "next/server";
import { priceAlertRequestSchema } from "@/lib/schemas/workload";
import { isDatabaseConfigured } from "@/lib/db/supabase";
import { subscribePriceAlert } from "@/lib/db/reports";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { extractClientIp } from "@/lib/security/tokens";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        code: "DATABASE_NOT_CONFIGURED",
        error: "Price-change alert subscriptions require Supabase credentials to be configured.",
      },
      { status: 503 }
    );
  }

  const ip = extractClientIp(req.headers);
  const rl = await checkRateLimit({
    namespace: "price_alert",
    identifier: ip,
    maxRequests: 10,
    windowSeconds: 600,
  });

  if (!rl.allowed) {
    return NextResponse.json(
      { code: "RATE_LIMITED", error: "Too many subscription requests. Please try again later." },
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

  const parsed = priceAlertRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        code: "VALIDATION_ERROR",
        error: parsed.error.issues[0]?.message ?? "Please enter a valid email address.",
      },
      { status: 400 }
    );
  }

  try {
    const result = await subscribePriceAlert({
      email: parsed.data.email,
      reportId: parsed.data.reportId,
      watchedProviders: parsed.data.watchedProviders,
    });
    return NextResponse.json(
      { subscribed: true, duplicate: result.duplicate },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { code: "ALERT_FAILED", error: "Could not save your alert subscription right now." },
      { status: 500 }
    );
  }
}
