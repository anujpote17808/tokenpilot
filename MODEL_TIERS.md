# Model Tiers by Task Type (`2026-12-v1`)

TokenPilot evaluates model quality **per task type**, never via a single global leaderboard score.

Rank scale:
- **Tier 3 (Frontier)**: Suitable for `"Must stay frontier"`, `"Good enough is fine"`, and `"Cheapest that works"`.
- **Tier 2 (Balanced)**: Suitable for `"Good enough is fine"` and `"Cheapest that works"`.
- **Tier 1 (Small / High-Volume)**: Suitable for `"Cheapest that works"` and conservative simple-query routing.

---

## Task-Specific Capability Matrix

| Provider | Model | Chat | Class./Extract | Summarisation | Code Gen | RAG / Q&A | Agentic | Official Doc / Benchmark Basis |
| --- | --- | :---: | :---: | :---: | :---: | :---: | :---: | --- |
| OpenAI | `gpt-6.3-astra` | 3 | 3 | 3 | 3 | 3 | 3 | [OpenAI Astra docs](https://openai.com/api/pricing/) — FrontierMath Tier 4 (98%), ARC-AGI-3 (99.9%), ExploitBench (100%) |
| OpenAI | `gpt-6.2-sol` | 3 | 3 | 3 | 2 | 2 | 2 | OpenAI Sol docs — within 0.5 pts of Astra on FrontierCode 2.0 at ~1/5 cost |
| OpenAI | `gpt-6.1-terra` | 2 | 3 | 2 | 2 | 2 | 2 | OpenAI Terra docs — strong visual/writing efficiency; 3x faster than Astra/Sol |
| OpenAI | `gpt-6-luna` | 1 | 2 | 2 | 1 | 1 | 1 | OpenAI Luna docs — built for high-volume extraction, sorting, summarization |
| Anthropic | `claude-opus-5-5` | 3 | 3 | 3 | 3 | 3 | 3 | [Anthropic pricing/docs](https://www.anthropic.com/pricing#api) — flagship long-horizon coding & deep ambiguity |
| Anthropic | `claude-sonnet-5-5` | 3 | 3 | 3 | 3 | 3 | 2 | Anthropic Sonnet 5.5 docs — Terminal-Bench 4.0 & everyday engineering/extraction |
| Anthropic | `claude-haiku-5-5` | 2 | 2 | 2 | 1 | 2 | 1 | Anthropic Haiku 5.5 docs — high-volume extraction, classification, real-time routing |
| Google | `gemini-4-carbon` | 3 | 3 | 3 | 3 | 3 | 3 | [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing) — flagship reasoning/coding tier |
| Google | `gemini-3.8-flash` | 2 | 3 | 2 | 2 | 2 | 2 | Gemini Flash docs — balanced speed & structured extraction |
| Google | `gemini-3.5-flash-lite` | 1 | 2 | 1 | 1 | 1 | 1 | Gemini Flash-Lite docs — lightweight high-throughput tier |
| Mistral | `mistral-large-4` | 2 | 3 | 2 | 2 | 2 | 2 | [Mistral pricing](https://mistral.ai/pricing/) — cost-competitive generalist flagship |
| Mistral | `mistral-5-flash` | 2 | 2 | 2 | 1 | 2 | 1 | Mistral pricing/docs — fast chat, RAG, and structured responses |
| Mistral | `mistral-5-nano` | 1 | 2 | 1 | 1 | 1 | 1 | Mistral pricing/docs — lightweight classification and routing |
| DeepSeek | `deepseek-v4-pro` | 2 | 3 | 2 | 2 | 2 | 2 | [DeepSeek API docs](https://api-docs.deepseek.com/quick_start/pricing) — GPQA Diamond ~92.4%, DeepSWE v1.1 ~62.7% |
| DeepSeek | `deepseek-flash` | 2 | 3 | 2 | 3 | 2 | 2 | DeepSeek V4.1-Flash report — GPQA ~90.9%, DeepSWE v1.1 ~74.2%, Codeforces ~3471 |
| Together | `qwen/qwen3.7-max` | 2 | 3 | 2 | 2 | 2 | 2 | [Together pricing](https://www.together.ai/pricing) — open-weight flagship tier |
| Together | `meta-llama/llama-3.3-70b-instruct-turbo` | 2 | 2 | 2 | 1 | 2 | 1 | Together serverless docs — strong summarization/QA value |
| Together | `meta-llama/llama-3.1-8b-instruct-turbo` | 1 | 1 | 1 | 1 | 1 | 1 | Together serverless docs — simple routing/extraction |

---

## Judgment, Assumptions & Known Limitations

- **Conservative task ranking**: Where third-party task-specific benchmarks were incomplete, models were placed conservatively one tier lower (e.g., `mistral-large-4` at tier 2 for agentic/coding instead of tier 3) to avoid recommending risky downgrades.
- **No data-residency filter in v1**: Regulated healthcare/finance teams must verify SOC 2, HIPAA, BAA, and regional data-residency policies independently (especially before routing traffic to non-US/EU endpoints such as DeepSeek).
- **Thinking-token variance**: Output rates on reasoning models (e.g., Gemini 4 Carbon) include internal thinking tokens, so actual output costs may exceed simple visible-response token estimates.
- **Introductory rate expiry**: `gemini-3.8-flash` moves from `$0.75/$3.75` to `$1.50/$7.50` on `2027-01-01`; tier eligibility remains unchanged, but financial forecasts for 2027 should re-snapshot pricing.
