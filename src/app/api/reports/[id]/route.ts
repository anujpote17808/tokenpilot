import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isDatabaseConfigured } from "@/lib/db/supabase";
import { getReportByIdForOwner } from "@/lib/db/reports";
import { OWNER_COOKIE_NAME, sha256Hex } from "@/lib/security/tokens";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

export async function GET(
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
      { code: "DATABASE_NOT_CONFIGURED", error: "Database is not configured." },
      { status: 503 }
    );
  }

  const cookieToken = req.cookies.get(OWNER_COOKIE_NAME)?.value;
  const ownerSessionHash = cookieToken ? sha256Hex(cookieToken) : undefined;
  const accessToken = req.nextUrl.searchParams.get("token") ?? undefined;

  const result = await getReportByIdForOwner({
    id,
    ownerSessionHash,
    accessToken,
  });

  if (!result.authorized || !result.report) {
    return NextResponse.json(
      {
        code: result.tokenExpired ? "TOKEN_EXPIRED" : "UNAUTHORIZED",
        error: result.tokenExpired
          ? "This report access link has expired. Run a new analysis or request a fresh link."
          : "You do not have access to this report.",
      },
      { status: result.tokenExpired ? 410 : 403 }
    );
  }

  return NextResponse.json(result.report, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
