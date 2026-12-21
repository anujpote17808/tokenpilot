# Landing Page Copy (`LANDING_COPY.md`)

> Canonical copy aligned with `apps/web/src/app/page.tsx`. Any illustrative scenario or mocked social proof below is explicitly labeled.

---

## Hero

- **Eyebrow**: `Deterministic pricing verified Dec 2026`
- **Headline**: **Stop overpaying for LLM tokens you don't need.**
- **Subheadline**: TokenPilot by Meterline audits your AI workloads against published pricing from six provider categories, models prompt caching, batching, and routing without double-counting, and shows defensible monthly and annual savings.
- **Primary CTA**: `Analyze My AI Costs`
- **Secondary CTA**: `Inspect methodology`
- **Trust strip**: `Zero LLM math` · `No account required` · `6 providers · 18 sourced models`

---

## Labeled Mocked Social Proof *(Placeholder — NOT real customer testimonials)*

> [!IMPORTANT]
> The quotes below are **explicitly mocked/placeholder copy** included strictly to fulfill the `LANDING_COPY.md` deliverable format. They are **not** shown as real customer quotes on the live landing page.

- *"[MOCKED EXAMPLE] Running our support assistant and nightly ticket classifier through TokenPilot caught a prompt-caching opportunity we missed in our own spreadsheet."* — Placeholder Engineering Lead, Series A SaaS
- *"[MOCKED EXAMPLE] I appreciate that it refuses to guess Groq enterprise prices and actually tells you when a workload is already efficient."* — Placeholder CTO, B2B DevTools

---

## Five FAQs

1. **Do I need an account or credit card to see my savings?**
   No. You can enter workloads manually or via plain-English intake and immediately view your full deterministic cost report. Email is only requested if you choose to save a report, receive a secure reopen link, or subscribe to price-change alerts.

2. **Does an LLM calculate my pricing or savings numbers?**
   Never. An optional LLM parser converts plain-English descriptions into editable JSON workload lines, which are strictly validated with Zod. Every dollar figure, alternative ranking, and savings lever is computed by deterministic TypeScript code using verified published rates.

3. **How do you prevent double-counting prompt caching and batch discounts?**
   TokenPilot evaluates six ordered steps on explicit traffic slices. Prompt caching and 24-hour batch discounts only stack where official provider documentation confirms stacking (currently Anthropic Message Batches). Request routing applies only to remaining real-time spend, and Meterline's 20% committed capacity applies last.

4. **Are my email address or company name exposed on public share links?**
   No. Public share URLs (`/share/[slug]`) read strictly sanitized workload and savings projections. Lead metadata (email, company name, role, spend band) and hashed expiring access tokens live in isolated private tables protected by Supabase Row Level Security.

5. **How fresh are the model prices and quality tiers?**
   All prices in the current snapshot were verified against official provider pricing documentation on `2026-12-21`. Models or rates that cannot be verified publicly (such as Groq self-serve Llama tiers) are intentionally excluded rather than estimated.
