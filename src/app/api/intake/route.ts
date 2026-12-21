import { NextRequest, NextResponse } from "next/server";
import { intakeRequestSchema } from "@/lib/schemas/workload";
import { IntakeError, parseWorkloadWithAI } from "@/lib/ai/intake";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { extractClientIp } from "@/lib/security/tokens";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16 * 1024;

export async function POST(req: NextRequest) {
  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json(
      { code: "INPUT_TOO_LARGE", error: "Request body exceeds the 16 KB limit." },
      { status: 413 }
    );
  }

  const ip = extractClientIp(req.headers);
  const rl = await checkRateLimit({
    namespace: "intake",
    identifier: ip,
    maxRequests: 10,
    windowSeconds: 600, // 10 requests per 10 minutes per IP
  });

  if (!rl.allowed) {
    return NextResponse.json(
      {
        code: "RATE_LIMITED",
        error: "Too many AI parsing requests from your network. Please wait or use manual entry.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      }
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

  const parsed = intakeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        code: "VALIDATION_ERROR",
        error: parsed.error.issues[0]?.message ?? "Invalid workload description.",
      },
      { status: 400 }
    );
  }

  try {
    const result = await parseWorkloadWithAI(parsed.data.description);
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof IntakeError) {
      return NextResponse.json(
        { code: err.code, error: err.message },
        { status: err.httpStatus, headers: { "Cache-Control": "no-store" } }
      );
    }
    return NextResponse.json(
      {
        code: "PROVIDER_ERROR",
        error: "Unexpected error while parsing workload. Please use manual entry.",
      },
      { status: 500 }
    );
  }
}
