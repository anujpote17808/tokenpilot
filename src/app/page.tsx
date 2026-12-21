import Link from "next/link";
import {
  ArrowRight,
  Cpu,
  Database,
  Layers,
  Lock,
  Share2,
  SlidersHorizontal,
  Sparkles,
  CheckCircle2,
  FileCode2,
} from "lucide-react";
import { HeroSection } from "@/components/landing/hero-section";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { MODEL_CATALOG, VERIFIED_DATE } from "@/lib/catalog";
import { calculateReport } from "@/lib/cost-engine";
import { PROVIDER_LABELS, type ProviderId } from "@/lib/schemas/workload";
import { formatPercent, formatUsd } from "@/lib/utils";

const PROVIDERS: Array<{ id: ProviderId; summary: string; highlight: string }> = [
  {
    id: "openai",
    summary: "GPT-6.3 Astra, GPT-6.2 Sol, GPT-6.1 Terra, GPT-6 Luna",
    highlight: "Automatic prompt caching + 50% Batch/Flex",
  },
  {
    id: "anthropic",
    summary: "Claude Opus 5.5, Sonnet 5.5, Haiku 5.5",
    highlight: "5-min TTL caching + stackable 50% Batch API",
  },
  {
    id: "google",
    summary: "Gemini 4 Carbon, Gemini 3.8 Flash, Gemini 3.5 Flash-Lite",
    highlight: "Context caching + 50% async Batch API",
  },
  {
    id: "mistral",
    summary: "Mistral Large 4, Mistral 5 Flash, Mistral 5 Nano",
    highlight: "Published cache read rates + 50% Batch API",
  },
  {
    id: "deepseek",
    summary: "DeepSeek V4 Pro, DeepSeek V4.1 Flash",
    highlight: "Peak rates modeled conservatively (off-peak 50% less)",
  },
  {
    id: "together",
    summary: "Qwen 3.7 Max, Llama 3.3 70B Turbo, Llama 3.1 8B Turbo",
    highlight: "Hosted open-weight serverless + 50% Batch",
  },
];

const FAQS = [
  {
    q: "Do I need an account or credit card to see my savings?",
    a: "No. You can enter workloads manually or via plain-English intake and immediately view your full deterministic cost report. Email is only requested if you choose to save a report, receive a secure reopen link, or subscribe to price-change alerts.",
  },
  {
    q: "Does an LLM calculate my pricing or savings numbers?",
    a: "Never. An optional LLM parser converts plain-English descriptions into editable JSON workload lines, which are strictly validated with Zod. Every dollar figure, alternative ranking, and savings lever is computed by deterministic TypeScript code using verified published rates.",
  },
  {
    q: "How do you prevent double-counting prompt caching and batch discounts?",
    a: "TokenPilot evaluates six ordered steps on explicit traffic slices. Prompt caching and 24-hour batch discounts only stack where official provider documentation confirms stacking (currently Anthropic Message Batches). Request routing applies only to remaining real-time spend, and Meterline's 20% committed capacity applies last.",
  },
  {
    q: "Are my email address or company name exposed on public share links?",
    a: "No. Public share URLs (/share/[slug]) read strictly sanitized workload and savings projections. Lead metadata (email, company name, role, spend band) and hashed expiring access tokens live in isolated private tables protected by Supabase Row Level Security.",
  },
  {
    q: "How fresh are the model prices and quality tiers?",
    a: `All prices in the current snapshot were verified against official provider pricing documentation on ${VERIFIED_DATE}. Models or rates that cannot be verified publicly (such as Groq self-serve Llama tiers) are intentionally excluded rather than estimated.`,
  },
];

export default function HomePage() {
  // Deterministic illustrative example computed live from the real cost engine
  const illustrative = calculateReport([
    {
      id: "ex-1",
      label: "Customer support assistant",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      monthlyRequests: 40_000,
      avgInputTokens: 2_800,
      avgOutputTokens: 380,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixPct: 65,
      batchEligiblePct: 0,
    },
    {
      id: "ex-2",
      label: "Nightly ticket classification",
      provider: "anthropic",
      modelId: "claude-opus-5-5",
      monthlyRequests: 200_000,
      avgInputTokens: 650,
      avgOutputTokens: 60,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixPct: 40,
      batchEligiblePct: 100,
    },
  ]);

  const modelCount = MODEL_CATALOG.filter((m) => m.isAvailable).length;

  return (
    <>
      <HeroSection />

      {/* How it works */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-3">
          <Badge tone="teal">How it works</Badge>
          <h2 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            From raw prompt traffic to an auditable savings plan in minutes.
          </h2>
          <p className="text-base text-ink-secondary">
            Three transparent steps built for founders, CTOs, and staff engineers who
            distrust black-box savings claims.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            {
              step: "01",
              icon: Sparkles,
              title: "Describe or enter workloads",
              body: "Use the structured multi-line builder directly, or paste plain English for AI-assisted extraction that flags missing and inferred values for your review.",
            },
            {
              step: "02",
              icon: SlidersHorizontal,
              title: "Run deterministic engine",
              body: `We evaluate ${modelCount} sourced models across your task type, quality floor, repeated prefix ratio, and 24-hour batch eligibility without double-counting.`,
            },
            {
              step: "03",
              icon: Share2,
              title: "Save and share safely",
              body: "Inspect every lever and assumption, save your report via email with an expiring access link, and share a privacy-safe public URL with leadership.",
            },
          ].map(({ step, icon: Icon, title, body }) => (
            <Card key={step} className="flex flex-col gap-4 bg-surface/90">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-teal-accent/25 bg-deep-green text-teal-accent">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="font-mono text-xs text-ink-muted">{step}</span>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-semibold tracking-tight text-ink">{title}</h3>
                <p className="text-sm leading-relaxed text-ink-secondary">{body}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Supported Providers */}
      <section id="providers" className="border-y border-line bg-[#060f17]">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl space-y-3">
              <Badge tone="emerald">6 provider categories</Badge>
              <h2 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                Official published rates, verified {VERIFIED_DATE}.
              </h2>
              <p className="text-base text-ink-secondary">
                Every model entry records exact input, output, cache, and batch rules
                from official provider documentation.
              </p>
            </div>
            <Link
              href="/analyze"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-accent hover:underline"
            >
              Compare models in analyzer
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PROVIDERS.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-line bg-surface p-5 transition-colors hover:border-line-strong"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-ink">
                    {PROVIDER_LABELS[p.id]}
                  </h3>
                  <span className="h-2 w-2 rounded-full bg-teal-accent/70" aria-hidden="true" />
                </div>
                <p className="mt-2 text-xs font-mono leading-relaxed text-ink-secondary">
                  {p.summary}
                </p>
                <p className="mt-3 border-t border-line pt-3 text-xs text-ink-muted">
                  {p.highlight}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Illustrative Example — transparently labeled & computed live */}
      <section id="methodology" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5 space-y-5">
            <Badge tone="amber">Illustrative example · computed live</Badge>
            <h2 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              How six ordered levers avoid inflated savings.
            </h2>
            <p className="text-sm leading-relaxed text-ink-secondary">
              This illustrative scenario combines 40,000 support chat requests on{" "}
              <span className="font-mono text-ink">gpt-6.3-astra</span> (65% repeated
              system prefix) with 200,000 nightly ticket classifications on{" "}
              <span className="font-mono text-ink">claude-opus-5-5</span> (100% batch
              eligible). Actual savings depend entirely on your workload inputs.
            </p>
            <ol className="space-y-2.5 text-sm text-ink-secondary">
              {[
                "Baseline standard input + output spend",
                "Task-qualified model right-sizing",
                "Provider-specific prompt caching",
                "Verified 24-hour batch discounting",
                "Conservative 25% real-time routing",
                "20% Meterline committed capacity (last)",
              ].map((item, i) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-0.5 font-mono text-xs text-teal-accent">
                    {i + 1}.
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
            <Link
              href="/analyze"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-surface-elevated border border-line-strong px-4 text-sm font-medium text-ink hover:bg-[#173240] transition-colors"
            >
              Run your own numbers
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="lg:col-span-7">
            <Card className="bg-surface p-6 sm:p-7 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.1em] text-ink-muted">
                    Illustrative Scenario Output
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Not customer data — generated deterministically from snapshot{" "}
                    <span className="font-mono text-ink-secondary">
                      {illustrative.pricingSnapshotTag}
                    </span>
                  </p>
                </div>
                <Badge tone="emerald">
                  {formatPercent(illustrative.savingsPct)} modeled reduction
                </Badge>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-line bg-[#08151f] p-4">
                  <p className="text-xs text-ink-muted">Current / mo</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-ink tabular-nums">
                    {formatUsd(illustrative.currentMonthlyUsd)}
                  </p>
                </div>
                <div className="rounded-xl border border-line bg-[#08151f] p-4">
                  <p className="text-xs text-ink-muted">Optimized / mo</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-teal-accent tabular-nums">
                    {formatUsd(illustrative.optimizedMonthlyUsd)}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-accent/30 bg-deep-green p-4">
                  <p className="text-xs text-emerald-accent/80">Annual savings</p>
                  <p className="mt-1 font-mono text-xl font-semibold text-emerald-accent tabular-nums">
                    {formatUsd(illustrative.annualSavingsUsd, { decimals: 0 })}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {illustrative.leversSummary.map((lever) => (
                  <div key={lever.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-ink-secondary">{lever.label}</span>
                      <span className="font-mono text-ink tabular-nums">
                        {formatUsd(lever.monthlySavingsUsd)} / mo (
                        {formatPercent(lever.shareOfTotalSavingsPct, 0)})
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#08151f] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-teal-accent to-emerald-accent"
                        style={{
                          width: `${Math.min(100, Math.max(0, lever.shareOfTotalSavingsPct))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Feature overview + Security */}
      <section id="security" className="border-y border-line bg-[#060f17]">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-3">
            <Badge tone="teal">Engineering &amp; Security</Badge>
            <h2 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Built like production financial infrastructure.
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Layers,
                title: "Task-specific model tiers",
                body: "Quality floors are evaluated separately across chat, extraction, summarisation, coding, RAG, and agentic tasks.",
              },
              {
                icon: Lock,
                title: "Isolated lead privacy",
                body: "Public share links never query email, company name, role, spend band, or access tokens. RLS defaults to deny-all.",
              },
              {
                icon: Cpu,
                title: "Hard $5/day AI budget",
                body: "Plain-English intake enforces per-IP rate limits, timeouts, Zod validation, and an atomic server-side daily spend cap.",
              },
              {
                icon: Database,
                title: "Versioned pricing snapshots",
                body: "Every report stores the exact snapshot tag and assumptions used so numbers stay auditable over time.",
              },
              {
                icon: FileCode2,
                title: "Hashed expiring tokens",
                body: "Saved report access links use CSPRNG tokens stored strictly as SHA-256 hashes with expiration dates.",
              },
              {
                icon: CheckCircle2,
                title: "Honest low-savings signals",
                body: "When your stack is already efficient (<$50/mo savings), TokenPilot tells you directly and offers price-change alerts.",
              },
            ].map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="rounded-xl border border-line bg-surface p-5 space-y-2.5"
              >
                <Icon className="h-5 w-5 text-teal-accent" aria-hidden="true" />
                <h3 className="text-base font-semibold text-ink">{title}</h3>
                <p className="text-sm leading-relaxed text-ink-secondary">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-4xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="text-center space-y-3">
          <Badge tone="neutral">FAQ</Badge>
          <h2 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Frequently asked questions
          </h2>
        </div>

        <div className="mt-10 divide-y divide-line rounded-2xl border border-line bg-surface">
          {FAQS.map((faq) => (
            <details key={faq.q} className="group p-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-medium text-ink">
                <span>{faq.q}</span>
                <span className="font-mono text-lg text-teal-accent transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{faq.a}</p>
            </details>
          ))}
        </div>

        <div className="mt-14 rounded-2xl border border-teal-accent/25 bg-deep-green p-8 text-center sm:p-10">
          <h3 className="text-2xl font-semibold tracking-tight text-ink">
            Ready to audit your real LLM workload?
          </h3>
          <p className="mx-auto mt-2 max-w-lg text-sm text-ink-secondary">
            Zero signup required. Enter your traffic numbers or describe your stack in
            plain English and get a verifiable savings breakdown.
          </p>
          <Link
            href="/analyze"
            className="mt-6 inline-flex h-12 items-center gap-2 rounded-xl bg-teal-accent px-6 text-sm font-semibold text-[#041215] hover:bg-[#5eead4] transition-colors"
          >
            Analyze My AI Costs
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  );
}
