import { MODEL_CATALOG } from "@/lib/catalog";
import { getSupabaseAdmin, isDatabaseConfigured } from "@/lib/db/supabase";
import {
  aiIntakeResponseSchema,
  type AIIntakeResponse,
} from "@/lib/schemas/workload";

export type IntakeErrorCode =
  | "MISSING_API_KEY"
  | "RATE_LIMITED"
  | "BUDGET_EXHAUSTED"
  | "PROVIDER_TIMEOUT"
  | "INVALID_JSON"
  | "SCHEMA_MISMATCH"
  | "PROVIDER_ERROR";

export class IntakeError extends Error {
  constructor(
    public readonly code: IntakeErrorCode,
    message: string,
    public readonly httpStatus: number
  ) {
    super(message);
    this.name = "IntakeError";
  }
}

export const DEFAULT_DAILY_BUDGET_USD = 5.0;
export const DEFAULT_ESTIMATED_CALL_USD = 0.025; // Conservative reservation before provider call
export const DEFAULT_TIMEOUT_MS = 12_000;
export const DEFAULT_MAX_OUTPUT_TOKENS = 1_000;

export function buildIntakeSystemPrompt(): string {
  const catalogList = MODEL_CATALOG.filter((m) => m.isAvailable)
    .map((m) => `- provider="${m.provider}", modelId="${m.modelId}" (${m.displayName}, tier=${m.tierClass})`)
    .join("\n");

  return [
    "You are TokenPilot's structured workload extractor.",
    "Your ONLY job is to parse a plain-English description of LLM API workloads into strict JSON.",
    "NEVER calculate prices, costs, discounts, or savings.",
    "Return ONLY a single valid JSON object with NO markdown fences and NO extra prose.",
    "",
    "Supported provider & modelId catalog (pick the closest match when the user mentions a class like 'GPT-class' or 'Claude'):",
    catalogList,
    "",
    "Required JSON schema:",
    JSON.stringify({
      summary: "One concise sentence summarizing extracted workloads (max 300 chars).",
      globalMissingInformation: ["List any overall ambiguities or missing details."],
      lines: [
        {
          label: "Short workload name without emails/company names (max 80 chars)",
          provider: "openai | anthropic | google | mistral | deepseek | together",
          modelId: "exact modelId from catalog above",
          monthlyRequests: 40000,
          avgInputTokens: 2000,
          avgOutputTokens: 350,
          taskType: "chat | classification_extraction | summarisation | code_generation | rag_qa | agentic_multistep",
          qualityRequirement: "must_stay_frontier | good_enough | cheapest_that_works",
          repeatedPrefixPct: 0,
          batchEligiblePct: 0,
          inferredFields: ["avgInputTokens", "avgOutputTokens"],
          missingInformation: ["Exact output token length was not stated; assumed 350."],
        },
      ],
    }),
    "",
    "Rules:",
    "1. Whenever a value is not explicitly given in the prompt (for example, token counts, quality tier, or repeated prefix %), make a reasonable conservative estimate AND list the field name in `inferredFields` plus a plain-English note in `missingInformation`.",
    "2. Never invent prices or savings.",
    "3. If a nightly/offline/async job is mentioned, set batchEligiblePct to 100.",
    "4. If a long repeated system prompt is mentioned, infer repeatedPrefixPct (e.g., 50-70) and mark it in inferredFields.",
    "5. Strip personal names, email addresses, or company secrets from `label`.",
  ].join("\n");
}

export function getConfiguredAIProvider(): {
  provider: "openai" | "anthropic" | "gemini";
  apiKey: string | undefined;
  model: string;
} {
  const raw = (process.env.AI_PROVIDER ?? "openai").toLowerCase().trim();
  if (raw === "anthropic") {
    return {
      provider: "anthropic",
      apiKey: process.env.ANTHROPIC_API_KEY?.trim(),
      model: process.env.AI_MODEL?.trim() || "claude-haiku-5-5",
    };
  }
  if (raw === "gemini" || raw === "google") {
    return {
      provider: "gemini",
      apiKey: process.env.GEMINI_API_KEY?.trim(),
      model: process.env.AI_MODEL?.trim() || "gemini-3.8-flash",
    };
  }
  return {
    provider: "openai",
    apiKey: process.env.OPENAI_API_KEY?.trim(),
    model: process.env.AI_MODEL?.trim() || "gpt-6-luna",
  };
}

function getDailyBudgetCap(): number {
  const envVal = Number(process.env.AI_DAILY_BUDGET_USD);
  if (Number.isFinite(envVal) && envVal > 0 && envVal <= 5) {
    return envVal;
  }
  return DEFAULT_DAILY_BUDGET_USD;
}

/** In-memory daily ledger strictly when Supabase is not configured in local dev/tests. */
const localDailyBudget = new Map<string, number>();

async function reserveBudget(utcDay: string, estimatedUsd: number): Promise<boolean> {
  const cap = getDailyBudgetCap();

  if (isDatabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("try_reserve_llm_budget", {
      p_day: utcDay,
      p_estimated_usd: estimatedUsd,
      p_cap_usd: cap,
    });
    if (error) {
      throw new IntakeError(
        "PROVIDER_ERROR",
        "Unable to verify the daily AI budget right now. Please use manual entry.",
        503
      );
    }
    return Boolean(data);
  }

  const used = localDailyBudget.get(utcDay) ?? 0;
  if (used + estimatedUsd > cap) return false;
  localDailyBudget.set(utcDay, used + estimatedUsd);
  return true;
}

async function reconcileBudget(
  utcDay: string,
  reservedUsd: number,
  actualUsd: number
): Promise<void> {
  if (isDatabaseConfigured()) {
    try {
      const supabase = getSupabaseAdmin();
      await supabase.rpc("reconcile_llm_budget", {
        p_day: utcDay,
        p_reserved_usd: reservedUsd,
        p_actual_usd: actualUsd,
      });
    } catch {
      // Keep reservation intact conservatively if reconciliation fails
    }
    return;
  }

  const used = localDailyBudget.get(utcDay) ?? 0;
  localDailyBudget.set(utcDay, Math.max(0, used - reservedUsd + actualUsd));
}

export function validateAndNormalizeAIJson(rawText: string): AIIntakeResponse {
  const trimmed = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new IntakeError(
      "INVALID_JSON",
      "The AI parser returned malformed JSON. Please retry or use manual workload entry.",
      502
    );
  }

  const result = aiIntakeResponseSchema.safeParse(parsed);
  if (!result.success) {
    throw new IntakeError(
      "SCHEMA_MISMATCH",
      "The AI parser output did not match the required workload schema. Please use manual entry.",
      502
    );
  }

  // Ensure every extracted (provider, modelId) exists in our verified catalog
  const validLines = result.data.lines.map((line) => {
    const exactMatch = MODEL_CATALOG.find(
      (m) => m.isAvailable && m.provider === line.provider && m.modelId === line.modelId
    );
    if (exactMatch) return line;
    const providerFallback = MODEL_CATALOG.find(
      (m) => m.isAvailable && m.provider === line.provider
    );
    const chosen = providerFallback ?? MODEL_CATALOG[0]!;
    return {
      ...line,
      provider: chosen.provider,
      modelId: chosen.modelId,
      inferredFields: Array.from(new Set([...line.inferredFields, "modelId"])),
      missingInformation: [
        ...line.missingInformation,
        `Requested model "${line.modelId}" was not found in the verified catalog; substituted ${chosen.displayName}. Please confirm.`,
      ],
    };
  });

  return {
    ...result.data,
    lines: validLines,
  };
}

export interface IntakeProviderCallResult {
  rawText: string;
  estimatedActualUsd: number;
}

export type IntakeFetcher = (
  description: string,
  opts: { systemPrompt: string; model: string; apiKey: string; timeoutMs: number; maxTokens: number }
) => Promise<IntakeProviderCallResult>;

async function callConfiguredProvider(
  provider: "openai" | "anthropic" | "gemini",
  description: string,
  opts: { systemPrompt: string; model: string; apiKey: string; timeoutMs: number; maxTokens: number }
): Promise<IntakeProviderCallResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);

  try {
    if (provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${opts.apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: opts.model,
          temperature: 0,
          max_tokens: opts.maxTokens,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: opts.systemPrompt },
            { role: "user", content: description },
          ],
        }),
      });
      if (!res.ok) {
        if (res.status === 429) {
          throw new IntakeError(
            "RATE_LIMITED",
            "The AI provider rate limit was reached. Please wait a moment or enter workloads manually.",
            429
          );
        }
        throw new IntakeError(
          "PROVIDER_ERROR",
          `AI provider returned HTTP ${res.status}. Please use manual entry.`,
          502
        );
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const rawText = data.choices?.[0]?.message?.content ?? "";
      const promptTokens = data.usage?.prompt_tokens ?? 1000;
      const completionTokens = data.usage?.completion_tokens ?? 400;
      // Conservative upper-bound accounting estimate ($2/$10 per 1M)
      const estimatedActualUsd = (promptTokens / 1e6) * 2 + (completionTokens / 1e6) * 10;
      return { rawText, estimatedActualUsd };
    }

    if (provider === "anthropic") {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": opts.apiKey,
          "anthropic-version": "2023-06-01",
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: opts.model,
          max_tokens: opts.maxTokens,
          temperature: 0,
          system: opts.systemPrompt,
          messages: [{ role: "user", content: description }],
        }),
      });
      if (!res.ok) {
        if (res.status === 429) {
          throw new IntakeError(
            "RATE_LIMITED",
            "The AI provider rate limit was reached. Please wait a moment or enter workloads manually.",
            429
          );
        }
        throw new IntakeError(
          "PROVIDER_ERROR",
          `AI provider returned HTTP ${res.status}. Please use manual entry.`,
          502
        );
      }
      const data = (await res.json()) as {
        content?: Array<{ text?: string }>;
        usage?: { input_tokens?: number; output_tokens?: number };
      };
      const rawText = data.content?.[0]?.text ?? "";
      const inputTokens = data.usage?.input_tokens ?? 1000;
      const outputTokens = data.usage?.output_tokens ?? 400;
      const estimatedActualUsd = (inputTokens / 1e6) * 2 + (outputTokens / 1e6) * 10;
      return { rawText, estimatedActualUsd };
    }

    // Google Gemini
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(opts.model)}:generateContent?key=${encodeURIComponent(opts.apiKey)}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: description }] }],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: opts.maxTokens,
          responseMimeType: "application/json",
        },
      }),
    });
    if (!res.ok) {
      if (res.status === 429) {
        throw new IntakeError(
          "RATE_LIMITED",
          "The AI provider rate limit was reached. Please wait a moment or enter workloads manually.",
          429
        );
      }
      throw new IntakeError(
        "PROVIDER_ERROR",
        `AI provider returned HTTP ${res.status}. Please use manual entry.`,
        502
      );
    }
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const inputTokens = data.usageMetadata?.promptTokenCount ?? 1000;
    const outputTokens = data.usageMetadata?.candidatesTokenCount ?? 400;
    const estimatedActualUsd = (inputTokens / 1e6) * 2 + (outputTokens / 1e6) * 10;
    return { rawText, estimatedActualUsd };
  } catch (err) {
    if (err instanceof IntakeError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new IntakeError(
        "PROVIDER_TIMEOUT",
        "AI workload parsing timed out. Please try again or use manual entry.",
        504
      );
    }
    throw new IntakeError(
      "PROVIDER_ERROR",
      "Could not reach the configured AI provider. Please use manual entry.",
      502
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function parseWorkloadWithAI(
  description: string,
  customFetcher?: IntakeFetcher
): Promise<AIIntakeResponse> {
  const cfg = getConfiguredAIProvider();
  if (!cfg.apiKey && !customFetcher) {
    throw new IntakeError(
      "MISSING_API_KEY",
      `No server API key is configured for AI provider "${cfg.provider}". Please enter your workload manually below.`,
      503
    );
  }

  const utcDay = new Date().toISOString().slice(0, 10);
  const reserved = await reserveBudget(utcDay, DEFAULT_ESTIMATED_CALL_USD);
  if (!reserved) {
    console.warn(`[TokenPilot] AI daily budget exhausted for ${utcDay}`);
    throw new IntakeError(
      "BUDGET_EXHAUSTED",
      "The daily $5.00 AI parsing budget has been reached for today. Manual workload entry remains fully available.",
      429
    );
  }

  const timeoutMs = Number(process.env.AI_REQUEST_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;
  const maxTokens = Number(process.env.AI_MAX_OUTPUT_TOKENS) || DEFAULT_MAX_OUTPUT_TOKENS;
  const systemPrompt = buildIntakeSystemPrompt();

  try {
    const response = customFetcher
      ? await customFetcher(description, {
          systemPrompt,
          model: cfg.model,
          apiKey: cfg.apiKey ?? "mock-key",
          timeoutMs,
          maxTokens,
        })
      : await callConfiguredProvider(cfg.provider, description, {
          systemPrompt,
          model: cfg.model,
          apiKey: cfg.apiKey!,
          timeoutMs,
          maxTokens,
        });

    const validated = validateAndNormalizeAIJson(response.rawText);
    await reconcileBudget(utcDay, DEFAULT_ESTIMATED_CALL_USD, response.estimatedActualUsd);
    return validated;
  } catch (err) {
    // Refund reservation on timeout/network failure so transient errors don't drain budget unfairly
    const actualOnError =
      err instanceof IntakeError &&
      (err.code === "INVALID_JSON" || err.code === "SCHEMA_MISMATCH")
        ? DEFAULT_ESTIMATED_CALL_USD
        : 0;
    await reconcileBudget(utcDay, DEFAULT_ESTIMATED_CALL_USD, actualOnError);
    throw err;
  }
}

export function resetLocalBudgetForTests(): void {
  localDailyBudget.clear();
}
