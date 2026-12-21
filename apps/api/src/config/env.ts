export interface ApiEnvConfig {
  port: number;
  host: string;
  nodeEnv: string;
  appUrl: string;
  corsOrigins: string[];
  aiProvider: "openai" | "anthropic" | "gemini";
  aiModel: string;
  aiDailyBudgetUsd: number;
  aiRequestTimeoutMs: number;
  aiMaxOutputTokens: number;
  supabaseConfigured: boolean;
  aiIntakeConfigured: boolean;
  emailConfigured: boolean;
}

export function getAIProviderConfig(): {
  provider: "openai" | "anthropic" | "gemini";
  apiKey: string | undefined;
  model: string;
} {
  const raw = (process.env.AI_PROVIDER ?? "openai").toLowerCase().trim();
  if (raw === "anthropic") {
    return {
      provider: "anthropic",
      apiKey: process.env.ANTHROPIC_API_KEY?.trim() || undefined,
      model: process.env.AI_MODEL?.trim() || "claude-haiku-5-5",
    };
  }
  if (raw === "gemini" || raw === "google") {
    return {
      provider: "gemini",
      apiKey: process.env.GEMINI_API_KEY?.trim() || undefined,
      model: process.env.AI_MODEL?.trim() || "gemini-3.8-flash",
    };
  }
  return {
    provider: "openai",
    apiKey: process.env.OPENAI_API_KEY?.trim() || undefined,
    model: process.env.AI_MODEL?.trim() || "gpt-6-luna",
  };
}

export function isDatabaseConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export function getCorsOrigins(): string[] {
  const raw = process.env.CORS_ORIGINS?.trim();
  if (raw) {
    return raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
  const defaults = new Set([appUrl, "http://localhost:3000", "http://127.0.0.1:3000"]);
  return Array.from(defaults);
}

export function loadEnvConfig(): ApiEnvConfig {
  const port = Number(process.env.API_PORT ?? process.env.PORT ?? 4000);
  const host = process.env.API_HOST?.trim() || "0.0.0.0";
  const ai = getAIProviderConfig();
  const rawBudget = Number(process.env.AI_DAILY_BUDGET_USD);
  const aiDailyBudgetUsd =
    Number.isFinite(rawBudget) && rawBudget > 0 && rawBudget <= 5 ? rawBudget : 5.0;

  return {
    port: Number.isFinite(port) && port > 0 ? port : 4000,
    host,
    nodeEnv: process.env.NODE_ENV ?? "development",
    appUrl: (process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000").replace(
      /\/$/,
      ""
    ),
    corsOrigins: getCorsOrigins(),
    aiProvider: ai.provider,
    aiModel: ai.model,
    aiDailyBudgetUsd,
    aiRequestTimeoutMs: Number(process.env.AI_REQUEST_TIMEOUT_MS) || 12_000,
    aiMaxOutputTokens: Number(process.env.AI_MAX_OUTPUT_TOKENS) || 1_000,
    supabaseConfigured: isDatabaseConfigured(),
    aiIntakeConfigured: Boolean(ai.apiKey),
    emailConfigured: isEmailConfigured(),
  };
}
