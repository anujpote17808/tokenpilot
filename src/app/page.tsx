import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function HomePage() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:px-8">
      <div className="max-w-2xl space-y-6">
        <h1 className="text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
          TokenPilot foundation ready.
        </h1>
        <p className="text-base leading-relaxed text-ink-secondary">
          Phase 2 foundation is in place with strict TypeScript, Tailwind CSS v4 design
          tokens, accessible UI primitives, and the health check endpoint.
        </p>
        <Link
          href="/analyze"
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-teal-accent px-5 text-sm font-semibold text-[#041215] hover:bg-[#5eead4] transition-colors"
        >
          Go to Analyzer
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
