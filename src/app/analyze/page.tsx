import type { Metadata } from "next";
import { WorkloadAnalyzer } from "@/components/analyzer/workload-analyzer";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Workload Analyzer",
  description:
    "Configure multiple LLM workloads across six AI providers or parse plain English to calculate deterministic monthly and annual savings.",
};

export default function AnalyzePage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="max-w-2xl space-y-3">
        <Badge tone="teal">No account required</Badge>
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          LLM Workload Analyzer
        </h1>
        <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
          Add one or more production AI workloads below. TokenPilot evaluates eligible
          alternatives across six providers using verified published rates, prompt
          caching rules, 24-hour batch discounts, request routing, and committed capacity.
        </p>
      </div>

      <WorkloadAnalyzer />
    </div>
  );
}
