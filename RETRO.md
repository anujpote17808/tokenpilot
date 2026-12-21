# Retrospective (`RETRO.md`)

> Honest engineering reflection written after Day 1 implementation (`2026-12-21`). Each answer targets 150–400 words.

## 1. What went well?

The biggest win was grounding the entire product on a pure, deterministic TypeScript cost engine before touching complex backend or AI flows. Separating `packages/model-catalog/src/models.ts` from `packages/cost-engine/src/engine.ts` let us encode provider-specific billing semantics explicitly — such as Anthropic's documented stacking of prompt caching with 50% Message Batches versus conservative non-stacking defaults for OpenAI, Google, Mistral, and Together AI, and DeepSeek's peak-versus-off-peak window structure without inventing a third SKU. Writing the invariant test `baseline - sum(leverSavings) === optimized` immediately confirmed that zero double-counting holds across mixed real-time and batch traffic.

Researching official late-2026 pricing pages early also paid off heavily. Rather than reusing stale mental-model prices from older model generations, we verified active models, source URLs, and expiration caveats (for instance, Gemini 3.8 Flash's introductory rate ending December 31, 2026, and Groq's core Llama models shifting to Enterprise Contact Sales). That honesty shaped both the catalog and the methodology copy inside the UI.

Finally, building strict TypeScript (`noUncheckedIndexedAccess`, `noImplicitOverride`), Zod contracts shared between client and server, and 34 automated unit/integration/component tests on day one meant every major route compiled cleanly on the first production build with zero ESLint errors.

## 2. What was harder than expected?

Two areas took more engineering care than anticipated. First, modeling provider pricing honestly without silent over-promising proved subtle: prompt caching is not uniform across vendors. OpenAI offers automatic caching without write surcharges on short contexts, Anthropic and Gemini 4 charge `1.25x` cache writes with TTL caveats, and DeepSeek bills peak/off-peak instead of a separate 24-hour batch API. Designing a single typed model entry that stays transparent, auditable, and strictly non-double-counting required splitting each workload line into explicit real-time and batch slices before applying levers 3, 4, and 5.

Second, verifying compatibility across newer package majors (`next 16.5.3`, `react 19.3.1`, `@react-three/fiber 9.8.2`, `zod 4.6.7`, `@types/three`) required resolving version skews (for example `@types/three` lagging one minor version behind `three`) and handling sandbox constraints during `next build` and Vitest execution. Keeping React Three Fiber cleanly lazy-loaded with an error boundary and static SVG fallback added discipline so the 3D hero enhances credibility without hurting analyzer speed.

## 3. What would you do differently with another week?

With an additional week, I would prioritize three upgrades grounded in real user feedback rather than more visual flair. First, I would add a live **pricing snapshot sync job** (scheduled GitHub Action fetching official pricing pages and opening a PR with diffs for human review) so `verifiedAt` never silently goes stale past December 31, 2026 — especially for introductory tiers like Gemini 3.8 Flash.

Second, I would add **CSV/JSON log ingestion** (anonymized usage exports from OpenAI, Anthropic, or OpenRouter dashboards) so engineering teams don't have to estimate average input/output token lengths manually. Real token-length distributions often exhibit heavy tails above long-context pricing cliffs (`>272K` for OpenAI or `>100K` for Haiku 5.5), which averages hide.

Third, I would run full Playwright E2E tests plus real mobile Lighthouse audits against the deployed Vercel URL backed by live Supabase and Resend credentials, inspect actual Core Web Vitals, and complete three structured discovery interviews before tuning the Meterline committed-capacity conversion flow.

## 4. Which technical or product assumption carries the highest risk?

The highest-risk **product** assumption is that our task-specific capability tiers (`1`, `2`, `3`) match a buyer's actual quality bar. A single missed edge case — for example, a subtle prompt-following regression when moving from a frontier model to a tier-2 model on RAG citations or structured JSON adherence — destroys trust in the entire savings report faster than a 10% pricing rounding error ever would. That is why every recommendation surfaces official source links, task-level caveats, and conservative `"Must stay frontier"` guardrails that disable routing downgrades entirely.

The highest-risk **technical** assumption is average-token modeling versus percentile distributions (`p95`/`p99` context lengths). If 8% of a customer's prompts cross a long-context pricing cliff (`>100K` or `>272K` tokens), flat averages can understate baseline spend and distort caching ROI. Explicitly warning users about context-tier cutoffs mitigates this for v1, while real log ingestion is the right long-term fix.

## 5. What did building this end-to-end teach you about AI product engineering?

Building a credible AI SaaS means knowing **where not to use an LLM**. Early temptation is to let a frontier model handle natural-language intake *and* spit out formatted cost tables with persuasive commentary. Doing so introduces silent arithmetic errors, stale hallucinated rates, and zero auditability — fatal flaws when speaking to finance leads or staff engineers. Restricting the LLM strictly to structured extraction with Zod validation, explicit `inferredFields`, hard server-side `$5/day` atomic budgeting, and graceful fallback to manual entry turned AI from a liability into a low-risk accelerator.

Equally important was treating privacy and honesty as architectural constraints rather than footer disclaimers: separating `reports` from `email_leads` in PostgreSQL, storing only SHA-256 hashes of expiring access tokens, telling low-savings users truthfully when optimization isn't worth the engineering lift, and never fabricating customer quotes or pricing entries.
