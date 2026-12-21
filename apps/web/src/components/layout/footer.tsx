import Link from "next/link";
import { BrandLogo } from "./brand-logo";

export function Footer() {
  return (
    <footer className="border-t border-line bg-[#050d14]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-3">
            <BrandLogo showSubtext />
            <p className="max-w-sm text-sm leading-relaxed text-ink-secondary">
              Deterministic AI API cost intelligence and optimization. Compare verified
              provider rates across caching, batching, routing, and committed capacity
              with zero opaque math.
            </p>
            <p className="text-xs text-ink-muted">
              Meterline is a fictional company created for the Credex Web Development
              Internship Round 1 assignment (2026). This is an independent project and
              not an existing Credex product.
            </p>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Product
            </h2>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li>
                <Link href="/analyze" className="hover:text-ink transition-colors">
                  Workload Analyzer
                </Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="hover:text-ink transition-colors">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/#providers" className="hover:text-ink transition-colors">
                  Supported Providers
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Transparency
            </h2>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li>
                <Link href="/#methodology" className="hover:text-ink transition-colors">
                  Pricing Methodology
                </Link>
              </li>
              <li>
                <Link href="/#security" className="hover:text-ink transition-colors">
                  Security &amp; Privacy
                </Link>
              </li>
              <li>
                <Link href="/#faq" className="hover:text-ink transition-colors">
                  FAQ
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Status &amp; Verification
            </h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Every recommendation references published official provider pricing with
              explicit verification dates and assumptions.
            </p>
            <Link
              href="/api/health"
              className="inline-flex items-center gap-2 text-xs font-mono text-teal-accent hover:underline"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-accent" aria-hidden="true" />
              /api/health
            </Link>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-line pt-6 text-xs text-ink-muted sm:flex-row sm:items-center">
          <p>&copy; 2026 Meterline · TokenPilot (Independent Internship Assignment).</p>
          <p>No account required to calculate savings.</p>
        </div>
      </div>
    </footer>
  );
}
