# Pricing Sources — TokenPilot (`2026-12-v1`)

All model prices were researched against official provider documentation and verified on **`2026-12-21`**.
Currency: **USD**. Unit: **per 1,000,000 tokens (`per_1m_tokens`)**.

Unverified SKUs or enterprise-only pricing pages are intentionally excluded rather than guessed.

---

## Verified Provider Pricing Table

| Provider | Model ID | Tier | Input | Output | Cache Write | Cache Read | Batch Input | Batch Output | Stacks Cache+Batch? | Official Source URL | Verified |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | :---: | --- | --- |
| OpenAI | `gpt-6.3-astra` | flagship | $8.00 | $40.00 | — | $0.40 | $4.00 | $20.00 | No (conservative) | https://openai.com/api/pricing/ | 2026-12-21 |
| OpenAI | `gpt-6.2-sol` | mid | $2.00 | $10.00 | — | $0.10 | $1.00 | $5.00 | No (conservative) | https://openai.com/api/pricing/ | 2026-12-21 |
| OpenAI | `gpt-6.1-terra` | mid | $1.00 | $5.00 | — | $0.05 | $0.50 | $2.50 | No (conservative) | https://openai.com/api/pricing/ | 2026-12-21 |
| OpenAI | `gpt-6-luna` | small | $0.10 | $0.50 | — | — | $0.05 | $0.25 | No | https://openai.com/api/pricing/ | 2026-12-21 |
| Anthropic | `claude-opus-5-5` | flagship | $4.00 | $20.00 | $5.00 | $0.20 | $2.00 | $10.00 | **Yes** | https://www.anthropic.com/pricing#api | 2026-12-21 |
| Anthropic | `claude-sonnet-5-5` | mid | $2.00 | $10.00 | $2.50 | $0.10 | $1.00 | $5.00 | **Yes** | https://www.anthropic.com/pricing#api | 2026-12-21 |
| Anthropic | `claude-haiku-5-5` | small | $0.10 | $0.50 | $0.125 | $0.01 | $0.05 | $0.25 | **Yes** | https://www.anthropic.com/pricing#api | 2026-12-21 |
| Google Gemini | `gemini-4-carbon` | flagship | $4.00 | $20.00 | $5.00 | $0.20 | $2.00 | $10.00 | No (conservative) | https://ai.google.dev/gemini-api/docs/pricing | 2026-12-21 |
| Google Gemini | `gemini-3.8-flash` | mid | $0.75 | $3.75 | — | $0.0375 | $0.375 | $1.875 | No (conservative) | https://ai.google.dev/gemini-api/docs/pricing | 2026-12-21 |
| Google Gemini | `gemini-3.5-flash-lite` | small | $0.30 | $2.50 | — | — | $0.15 | $1.25 | No | https://ai.google.dev/gemini-api/docs/pricing | 2026-12-21 |
| Mistral AI | `mistral-large-4` | flagship | $0.70 | $2.10 | — | $0.07 | $0.35 | $1.05 | No (conservative) | https://mistral.ai/pricing/ | 2026-12-21 |
| Mistral AI | `mistral-5-flash` | mid | $0.21 | $0.60 | — | $0.025 | $0.105 | $0.30 | No (conservative) | https://mistral.ai/pricing/ | 2026-12-21 |
| Mistral AI | `mistral-5-nano` | small | $0.105 | $0.30 | — | $0.0125 | $0.0525 | $0.15 | No (conservative) | https://mistral.ai/pricing/ | 2026-12-21 |
| DeepSeek | `deepseek-v4-pro` | flagship | $1.32 | $3.96 | — | $0.044 | — | — | N/A | https://api-docs.deepseek.com/quick_start/pricing | 2026-12-21 |
| DeepSeek | `deepseek-flash` | mid | $0.30 | $1.20 | — | $0.006 | — | — | N/A | https://api-docs.deepseek.com/quick_start/pricing | 2026-12-21 |
| Together AI | `qwen/qwen3.7-max` | flagship | $2.50 | $7.50 | — | $0.50 | $1.25 | $3.75 | No (conservative) | https://www.together.ai/pricing | 2026-12-21 |
| Together AI | `meta-llama/llama-3.3-70b-instruct-turbo` | mid | $0.88 | $0.88 | — | — | $0.44 | $0.44 | No | https://www.together.ai/pricing | 2026-12-21 |
| Together AI | `meta-llama/llama-3.1-8b-instruct-turbo` | small | $0.18 | $0.18 | — | — | $0.09 | $0.09 | No | https://www.together.ai/pricing | 2026-12-21 |

---

## Provider-Specific Notes & Exclusions

- **OpenAI**: Short-context standard tier (`<=272K` input tokens). Long-context requests `>272K` incur higher rates. `gpt-6-luna` cached input rate omitted conservatively pending explicit SKU verification. Batch/Flex discount is 50%.
- **Anthropic**: 5-minute TTL cache writes cost `1.25x` base input (1-hr TTL is `2.0x`, not modeled conservatively). Message Batches API gives 50% off input, output, cache writes, and cache reads, officially confirmed to stack with prompt caching (cache hits in batch mode are best-effort). `claude-haiku-5-5` rates shown are for prompts `<=100K` tokens (`>100K` is `$0.50/$2.50`).
- **Google Gemini**: `gemini-3.8-flash` introductory pricing (`$0.75/$3.75`) is valid through `2026-12-31`; scheduled standard rate starting `2027-01-01` is `$1.50/$7.50`. Output rates include thinking/reasoning tokens. Explicit context cache hourly storage charges (`~$1.00/1M/hr`) are noted but excluded for brief TTL windows.
- **Mistral AI**: Global standard tier rates. Regional EU/US data residency endpoints add `+10%`. Batch API provides a flat 50% discount per `https://docs.mistral.ai/capabilities/batch/`.
- **DeepSeek**: Peak window rates (`01:00–04:00` and `06:00–10:00` UTC Mon–Fri) are used conservatively; Off-Peak rates are 50% lower. DeepSeek officially offers two text-generation API models (`deepseek-v4-pro` and `deepseek-flash`), so no third SKU was invented. No separate 24-hour Batch API SKU exists.
- **Together AI vs. Groq**: Groq's core Meta Llama models (`llama-3.1-8b-instant`, `llama-3.3-70b-versatile`) transitioned to Enterprise / Contact Sales pricing without public self-serve rates, so they are **excluded**. **Together AI** is included as the verified hosted open-weight provider with published serverless rates.
