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

export const SPEND_BANDS = [
  "under_500",
  "500_to_2500",
  "2500_to_10000",
  "10000_to_50000",
  "over_50000",
] as const;

export type SpendBand = (typeof SPEND_BANDS)[number];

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

export const SPEND_BAND_LABELS: Record<SpendBand, string> = {
  under_500: "Under $500 / mo",
  "500_to_2500": "$500 – $2,500 / mo",
  "2500_to_10000": "$2,500 – $10,000 / mo",
  "10000_to_50000": "$10,000 – $50,000 / mo",
  over_50000: "Over $50,000 / mo",
};

export const OWNER_COOKIE_NAME = "tp_owner_session";
export const PREVIEW_REPORT_ID = "preview";
