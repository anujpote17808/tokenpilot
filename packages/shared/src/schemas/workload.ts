import { z } from "zod";
import {
  PROVIDER_IDS,
  QUALITY_REQUIREMENTS,
  SPEND_BANDS,
  TASK_TYPES,
} from "../constants/labels.js";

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

export const saveReportRequestSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(254),
  companyName: z.string().trim().max(120).optional().default(""),
  role: z.string().trim().max(100).optional().default(""),
  spendBand: z.enum(SPEND_BANDS).optional(),
  makePublic: z.boolean().optional().default(true),
});

export type SaveReportRequest = z.infer<typeof saveReportRequestSchema>;

export const priceAlertRequestSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(254),
  reportId: z.string().uuid().optional(),
  watchedProviders: z.array(z.enum(PROVIDER_IDS)).max(6).optional().default([]),
});

export type PriceAlertRequest = z.infer<typeof priceAlertRequestSchema>;

export const reportIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const shareSlugParamSchema = z.object({
  slug: z.string().regex(/^[a-zA-Z0-9]{8,24}$/),
});
