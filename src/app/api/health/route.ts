import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabaseConfigured = Boolean(
    process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  const aiProvider = process.env.AI_PROVIDER ?? "openai";
  const aiConfigured = Boolean(
    (aiProvider === "openai" && process.env.OPENAI_API_KEY) ||
      (aiProvider === "anthropic" && process.env.ANTHROPIC_API_KEY) ||
      (aiProvider === "gemini" && process.env.GEMINI_API_KEY)
  );
  const emailConfigured = Boolean(process.env.RESEND_API_KEY);

  return NextResponse.json(
    {
      status: "ok",
      service: "tokenpilot",
      timestamp: new Date().toISOString(),
      capabilities: {
        database: supabaseConfigured ? "configured" : "missing_env",
        aiIntake: aiConfigured ? "configured" : "missing_env",
        email: emailConfigured ? "configured" : "missing_env",
      },
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
