# Unit Economics & Path to $1M ARR (`UNIT_ECONOMICS.md`)

> All figures below are **transparent illustrative modeling assumptions** for Meterline's fictional business case — not historical customer revenue or verified market averages.

## 1. Cost to Serve a Single Anonymous Analysis

| Cost Component | Unit Assumption | Cost per Report |
| --- | --- | ---: |
| Deterministic cost engine (`POST /api/reports`) | `<5 ms` Vercel CPU compute | `~$0.00001` |
| Postgres storage (`reports` + `workload_lines`) | ~1.5 KB row set | `~$0.00002` |
| Optional AI Intake (`POST /api/intake`, ~20% adoption) | ~1,200 in / 350 out tokens on `gpt-6-luna` ($0.10/$0.50 per 1M) | `~$0.00006` blended (`$0.0003` per AI call) |
| Transactional Email (Resend, ~15% save rate) | ~$0.0004–$0.001 per email | `~$0.00015` blended |
| **Total blended COGS per report** | | **`~$0.00024`** |

Even at **`10,000` reports/day** (`300,000/month`), variable infrastructure cost is roughly **`$72–$150/month`** plus fixed baseline SaaS hosting (~`$45–$100/month` for Vercel Pro + Supabase Pro). The `$5.00/day` hard AI cap limits worst-case abuse spend to **`$150/month`**.

## 2. Monetization Model (Meterline Committed Capacity)

Meterline monetizes high-spend teams (`>$1,000/mo` savings opportunity) via two complementary revenue streams:
1. **Committed-capacity routing margin**: Customer routes eligible post-optimization spend through Meterline; Meterline negotiates bulk/enterprise commitments across providers (illustrative ~28% discount vs. list) and passes **20%** to the customer, retaining an **8% gross spread** (or SaaS platform fee floor).
2. **Pro Monitoring Tier (mid-market teams)**: `$199/month` flat fee for automated invoice ingestion, drift/price-change alerts, weekly savings digests, and Slack/SSO integration.

## 3. Illustrative Path to $1M ARR in 18 Months

| Metric | Target Assumption | Calculation |
| --- | --- | --- |
| Committed-capacity customers | `25` teams | Average `$25,000/mo` routed LLM spend × `8%` spread = **`$2,000/mo`** ACV contribution × 12 = **`$24,000` ARR/team** |
| Revenue from Committed Capacity | `25 × $24,000` | **`$600,000` ARR** |
| Pro Monitoring SaaS customers | `168` teams | `168 × $199/mo × 12` = **`$401,184` ARR** |
| **Total Modeled ARR (Month 18)** | | **`$1,001,184` ARR** |

## 4. Funnel Assumptions Required

To win `25` committed-capacity accounts and `168` Pro subscribers over 18 months:
- `~25,000` unique analyzer runs (~`1,400/month` average, ramping from 300 in M1 to 3,000+ in M18)
- `~18%` report save rate → `~4,500` saved email leads
- `~35%` of saved reports exceed `$1,000/mo` savings → `~1,575` qualified high-savings leads
- `~1.6%` close rate on qualified high-savings leads → **`25` committed-capacity accounts**
- `~3.7%` conversion on saved reports → **`168` Pro Monitoring subscribers**

## 5. Key Sensitivities & Risks

- If provider list prices collapse another 50%, average routed spend per customer drops — requiring either higher customer volume or shifting pricing toward flat workflow/observability fees (`Pro` tier).
- Gross margin depends heavily on keeping acquisition organic (shareable reports + developer content) rather than high-CAC paid search ads.
- Note: These unit economics assume real validation during Phase 2+ customer discovery; no conversion rate is claimed as proven yet.
