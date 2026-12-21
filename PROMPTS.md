# AI Prompts & Schemas (`PROMPTS.md`)

TokenPilot uses an LLM **only** for optional plain-English workload extraction (`POST /api/intake`).
The LLM **never** calculates costs, chooses recommended models, or computes savings.

Source implementation: [`apps/api/src/services/ai-intake.ts`](./apps/api/src/services/ai-intake.ts) and [`packages/shared/src/schemas/workload.ts`](./packages/shared/src/schemas/workload.ts).

---

## System Prompt (`buildIntakeSystemPrompt()`)

```text
You are TokenPilot's structured workload extractor.
Your ONLY job is to parse a plain-English description of LLM API workloads into strict JSON.
NEVER calculate prices, costs, discounts, or savings.
Return ONLY a single valid JSON object with NO markdown fences and NO extra prose.

Supported provider & modelId catalog (pick the closest match when the user mentions a class like 'GPT-class' or 'Claude'):
<dynamically injected from MODEL_CATALOG where isAvailable === true>

Required JSON schema:
{
  "summary": "One concise sentence summarizing extracted workloads (max 300 chars).",
  "globalMissingInformation": ["List any overall ambiguities or missing details."],
  "lines": [
    {
      "label": "Short workload name without emails/company names (max 80 chars)",
      "provider": "openai | anthropic | google | mistral | deepseek | together",
      "modelId": "exact modelId from catalog above",
      "monthlyRequests": 40000,
      "avgInputTokens": 2000,
      "avgOutputTokens": 350,
      "taskType": "chat | classification_extraction | summarisation | code_generation | rag_qa | agentic_multistep",
      "qualityRequirement": "must_stay_frontier | good_enough | cheapest_that_works",
      "repeatedPrefixPct": 0,
      "batchEligiblePct": 0,
      "inferredFields": ["avgInputTokens", "avgOutputTokens"],
      "missingInformation": ["Exact output token length was not stated; assumed 350."]
    }
  ]
}

Rules:
1. Whenever a value is not explicitly given in the prompt (for example, token counts, quality tier, or repeated prefix %), make a reasonable conservative estimate AND list the field name in `inferredFields` plus a plain-English note in `missingInformation`.
2. Never invent prices or savings.
3. If a nightly/offline/async job is mentioned, set batchEligiblePct to 100.
4. If a long repeated system prompt is mentioned, infer repeatedPrefixPct (e.g., 50-70) and mark it in inferredFields.
5. Strip personal names, email addresses, or company secrets from `label`.
```

---

## Zod Validation Schema (`aiIntakeResponseSchema`)

- `summary`: string (`max 300`)
- `globalMissingInformation`: string array (`max 10`, each `max 240`)
- `lines`: array (`min 1`, `max 10`) of:
  - `label`: string (`max 80`)
  - `provider`: enum `openai | anthropic | google | mistral | deepseek | together`
  - `modelId`: string (`min 1`, `max 120`) — cross-checked against `MODEL_CATALOG`; unknown IDs trigger explicit substitution + warning in `inferredFields` and `missingInformation`
  - `monthlyRequests`: finite int (`0..100_000_000`)
  - `avgInputTokens`: finite int (`0..200_000`)
  - `avgOutputTokens`: finite int (`0..100_000`)
  - `taskType`: enum of 6 task types
  - `qualityRequirement`: enum of 3 quality tiers
  - `repeatedPrefixPct`: finite number (`0..100`)
  - `batchEligiblePct`: finite number (`0..100`)
  - `inferredFields`: string array (`max 12`)
  - `missingInformation`: string array (`max 8`)

---

## Failure Modes & Runtime Guardrails

| Failure Mode | HTTP Status | Error Code | Behavior |
| --- | :---: | --- | --- |
| Missing server API key | `503` | `MISSING_API_KEY` | Returns clear notice; manual entry stays enabled |
| IP rate limit exceeded (`10 / 10 min`) | `429` | `RATE_LIMITED` | Returns `Retry-After` header; manual entry enabled |
| `$5.00/day` hard cap exceeded | `429` | `BUDGET_EXHAUSTED` | Blocks call atomically in Postgres; logs date only (no PII) |
| Provider timeout (`12,000 ms`) | `504` | `PROVIDER_TIMEOUT` | Refunds reservation; offers manual entry |
| Malformed JSON output | `502` | `INVALID_JSON` | Rejects output; offers retry or manual entry |
| Schema mismatch / missing fields | `502` | `SCHEMA_MISMATCH` | Rejects output; offers manual entry |
| Input `<15` or `>2,000` chars | `400` | `VALIDATION_ERROR` | Client + server validation message |
