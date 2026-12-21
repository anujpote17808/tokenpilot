import { z } from "zod";

export const PROVIDER_IDS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

export const TASK_TYPES = [
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multistep",
] as const;

export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = [
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
] as const;

export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

export const MODEL_TIER_CLASSES = ["flagship", "mid", "small"] as const;
export type ModelTierClass = (typeof MODEL_TIER_CLASSES)[number];

/**
 * Capability rank (1 = basic/small, 2 = balanced/mid, 3 = frontier)
 * Used deterministically per (taskType, model) rather than a single global score.
 */
export type TaskCapabilityRank = 1 | 2 | 3;

export const workloadLineInputSchema = z.object({
  id: z.string().min(1).max(64),
  label: z
    .string()
    .trim()
    .max(80, "Keep the label under 80 characters.")
    .optional()
    .default(""),
  provider: z.enum(PROVIDER_IDS),
  modelId: z.string().min(1, "Select a model.").max(120),
  monthlyRequests: z
    .number({ error: "Enter a valid request count." })
    .finite()
    .int("Monthly requests must be a whole number.")
    .min(0, "Cannot be negative.")
    .max(100_000_000, "Max 100,000,000 monthly requests per line."),
  avgInputTokens: z
    .number({ error: "Enter average input tokens." })
    .finite()
    .int("Must be a whole number.")
    .min(0, "Cannot be negative.")
    .max(200_000, "Max 200,000 average input tokens per request for standard-tier pricing."),
  avgOutputTokens: z
    .number({ error: "Enter average output tokens." })
    .finite()
    .int("Must be a whole number.")
    .min(0, "Cannot be negative.")
    .max(100_000, "Max 100,000 average output tokens per request."),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixPct: z
    .number({ error: "Enter a percentage from 0 to 100." })
    .finite()
    .min(0, "Minimum 0%.")
    .max(100, "Maximum 100%."),
  batchEligiblePct: z
    .number({ error: "Enter a percentage from 0 to 100." })
    .finite()
    .min(0, "Minimum 0%.")
    .max(100, "Maximum 100%."),
});

export type WorkloadLineInput = z.infer<typeof workloadLineInputSchema>;

export const createReportRequestSchema = z.object({
  lines: z
    .array(workloadLineInputSchema)
    .min(1, "Add at least one workload line.")
    .max(15, "Maximum 15 workload lines per report."),
  inputSource: z.enum(["manual", "ai_assisted"]).default("manual"),
});

export type CreateReportRequest = z.infer<typeof createReportRequestSchema>;

/** AI Intake schemas */
export const intakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(15, "Please describe your workload in at least 15 characters.")
    .max(2000, "Description must be 2,000 characters or fewer."),
});

export const aiExtractedLineSchema = z.object({
  label: z.string().max(80).default(""),
  provider: z.enum(PROVIDER_IDS),
  modelId: z.string().min(1).max(120),
  monthlyRequests: z.number().finite().int().min(0).max(100_000_000),
  avgInputTokens: z.number().finite().int().min(0).max(200_000),
  avgOutputTokens: z.number().finite().int().min(0).max(100_000),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixPct: z.number().finite().min(0).max(100),
  batchEligiblePct: z.number().finite().min(0).max(100),
  inferredFields: z.array(z.string().max(64)).max(12).default([]),
  missingInformation: z.array(z.string().max(200)).max(8).default([]),
});

export const aiIntakeResponseSchema = z.object({
  lines: z.array(aiExtractedLineSchema).min(1).max(10),
  globalMissingInformation: z.array(z.string().max(240)).max(10).default([]),
  summary: z.string().max(300).default(""),
});

export type AIExtractedLine = z.infer<typeof aiExtractedLineSchema>;
export type AIIntakeResponse = z.infer<typeof aiIntakeResponseSchema>;

/** Save report (lead capture) */
export const SPEND_BANDS = [
  "under_500",
  "500_to_2500",
  "2500_to_10000",
  "10000_to_50000",
  "over_50000",
] as const;

export const saveReportRequestSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(254),
  companyName: z.string().trim().max(120).optional().default(""),
  role: z.string().trim().max(100).optional().default(""),
  spendBand: z.enum(SPEND_BANDS).optional(),
  makePublic: z.boolean().optional().default(true),
});

export type SaveReportRequest = z.infer<typeof saveReportRequestSchema>;

/** Price-change alert signup */
export const priceAlertRequestSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(254),
  reportId: z.string().uuid().optional(),
  watchedProviders: z.array(z.enum(PROVIDER_IDS)).max(6).optional().default([]),
});

export type PriceAlertRequest = z.infer<typeof priceAlertRequestSchema>;

/** Human-readable display labels */
export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google Gemini",
  mistral: "Mistral AI",
  deepseek: "DeepSeek",
  together: "Together AI (Open-Weight)",
};

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chat: "Chat",
  classification_extraction: "Classification / Extraction",
  summarisation: "Summarisation",
  code_generation: "Code Generation",
  rag_qa: "RAG / Q&A",
  agentic_multistep: "Agentic / Multi-step",
};

export const QUALITY_REQUIREMENT_LABELS: Record<QualityRequirement, string> = {
  must_stay_frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest_that_works: "Cheapest that works",
};

export const QUALITY_REQUIREMENT_HELP: Record<QualityRequirement, string> = {
  must_stay_frontier:
    "Restricts recommendations strictly to tier-3 frontier models for this task. Routing downgrade is disabled.",
  good_enough:
    "Allows balanced tier-2 or better models for this task, plus conservative routing of simple non-batch traffic.",
  cheapest_that_works:
    "Allows any task-qualified model (tier-1+) and prioritizes lowest defensible total cost.",
};

export const SPEND_BAND_LABELS: Record<(typeof SPEND_BANDS)[number], string> = {
  under_500: "Under $500 / mo",
  "500_to_2500": "$500 – $2,500 / mo",
  "2500_to_10000": "$2,500 – $10,000 / mo",
  "10000_to_50000": "$10,000 – $50,000 / mo",
  over_50000: "Over $50,000 / mo",
};
