"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, ShieldCheck, Calculator } from "lucide-react";
import { motion } from "framer-motion";
import { HeroSceneFallback } from "./hero-scene-fallback";

const HeroScene3D = dynamic(() => import("./hero-scene-3d"), {
  ssr: false,
  loading: () => <HeroSceneFallback />,
});

export function HeroSection() {
  const [enable3D, setEnable3D] = React.useState(false);

  React.useEffect(() => {
    const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!isDesktop || prefersReduced) {
      return;
    }

    let cancelled = false;
    const activate = () => {
      if (!cancelled) setEnable3D(true);
    };

    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(activate, { timeout: 1500 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(id);
      };
    }

    const timer = window.setTimeout(activate, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <section className="relative overflow-hidden border-b border-line bg-grid-subtle">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px]"
        style={{
          background:
            "radial-gradient(ellipse 60% 55% at 22% 0%, rgba(16,185,129,0.12), transparent 70%), radial-gradient(ellipse 50% 45% at 85% 20%, rgba(45,212,191,0.10), transparent 70%)",
        }}
      />

      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-22 lg:grid-cols-12 lg:gap-10 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 space-y-6"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-accent/25 bg-deep-green px-3 py-1 text-xs font-medium text-teal-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-accent" aria-hidden="true" />
            Deterministic pricing verified Dec 2026
          </div>

          <h1 className="text-4xl font-semibold tracking-[-0.03em] text-ink sm:text-5xl lg:text-[54px] lg:leading-[1.06]">
            Stop overpaying for LLM tokens you don&apos;t need.
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
            TokenPilot by Meterline audits your AI workloads against published pricing
            from six provider categories, models prompt caching, batching, and routing
            without double-counting, and shows defensible monthly and annual savings.
          </p>

          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
            <Link
              href="/analyze"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-teal-accent px-6 text-sm font-semibold text-[#041215] transition-colors hover:bg-[#5eead4]"
            >
              Analyze My AI Costs
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/#methodology"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 text-sm font-medium text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
            >
              Inspect methodology
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <Calculator className="h-3.5 w-3.5 text-teal-accent" aria-hidden="true" />
              Zero LLM math
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-accent" aria-hidden="true" />
              No account required
            </span>
            <span className="font-mono text-[11px] text-ink-muted">
              6 providers · 18 sourced models
            </span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6"
        >
          <div className="h-[320px] w-full sm:h-[380px] lg:h-[400px]">
            {enable3D ? <HeroScene3D /> : <HeroSceneFallback />}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
