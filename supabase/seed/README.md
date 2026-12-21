# Supabase Seed Directory

TokenPilot's canonical model pricing snapshot lives in `packages/model-catalog/src/models.ts` and is served deterministically by `@tokenpilot/model-catalog`.

If you wish to seed `public.model_pricing_snapshots` for external SQL analytics or auditing, export the current snapshot tag (`2026-12-v1`) from `packages/model-catalog` into a SQL insert script here. Application runtime calculations never mutate this table directly.
