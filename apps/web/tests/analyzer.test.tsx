import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReportCalculationResult } from "@tokenpilot/shared";
import { WorkloadAnalyzer } from "@/features/analyzer/workload-analyzer";
import { CopyShareLink } from "@/features/share/copy-share-link";
import { ReportDashboard } from "@/features/report/report-dashboard";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/analyze",
}));

const MOCK_REPORT: ReportCalculationResult = {
  pricingSnapshotTag: "2026-12-v1",
  currency: "USD",
  calculatedAt: "2026-12-21T00:00:00.000Z",
  currentMonthlyUsd: 4400,
  optimizedMonthlyUsd: 600,
  monthlySavingsUsd: 3800,
  annualSavingsUsd: 45600,
  savingsPct: 86.4,
  calloutMode: "committed_capacity",
  leversSummary: [
    {
      id: "model_downgrade",
      label: "Model right-sizing",
      monthlySavingsUsd: 3000,
      shareOfTotalSavingsPct: 78.9,
    },
    {
      id: "prompt_caching",
      label: "Prompt caching",
      monthlySavingsUsd: 400,
      shareOfTotalSavingsPct: 10.5,
    },
    {
      id: "batch_processing",
      label: "Batch processing (24h)",
      monthlySavingsUsd: 0,
      shareOfTotalSavingsPct: 0,
    },
    {
      id: "request_routing",
      label: "Request routing",
      monthlySavingsUsd: 250,
      shareOfTotalSavingsPct: 6.6,
    },
    {
      id: "committed_capacity",
      label: "Meterline committed capacity (20%)",
      monthlySavingsUsd: 150,
      shareOfTotalSavingsPct: 4.0,
    },
  ],
  lines: [
    {
      lineId: "r1",
      label: "High-spend assistant",
      input: {
        id: "r1",
        label: "High-spend assistant",
        provider: "openai",
        modelId: "gpt-6.3-astra",
        monthlyRequests: 100_000,
        avgInputTokens: 3_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixPct: 60,
        batchEligiblePct: 0,
      },
      currentModel: {
        provider: "openai",
        modelId: "gpt-6.3-astra",
        displayName: "GPT-6.3 Astra",
        tierClass: "flagship",
        sourceUrl: "https://openai.com/api/pricing/",
        verifiedAt: "2026-12-21",
      },
      recommendedModel: {
        provider: "deepseek",
        modelId: "deepseek-flash",
        displayName: "DeepSeek V4.1 Flash",
        tierClass: "mid",
        taskRank: 2,
        sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
        verifiedAt: "2026-12-21",
        rationale: "Lowest-cost tier-2+ chat model.",
      },
      monthlyInputTokens: 300_000_000,
      monthlyOutputTokens: 50_000_000,
      currentInputCostUsd: 2400,
      currentOutputCostUsd: 2000,
      baselineMonthlyUsd: 4400,
      optimizedMonthlyUsd: 600,
      monthlySavingsUsd: 3800,
      annualSavingsUsd: 45600,
      savingsPct: 86.4,
      levers: [
        {
          id: "model_downgrade",
          label: "Model right-sizing",
          monthlySavingsUsd: 3000,
          spendBeforeUsd: 4400,
          spendAfterUsd: 1400,
          applied: true,
          explanation: "Moves traffic to DeepSeek V4.1 Flash.",
          assumptions: ["Verified rates."],
        },
      ],
      topAlternatives: [
        {
          provider: "deepseek",
          modelId: "deepseek-flash",
          displayName: "DeepSeek V4.1 Flash",
          tierClass: "mid",
          taskRank: 2,
          inputPer1M: 0.3,
          outputPer1M: 1.2,
          supportsCaching: true,
          supportsBatch: false,
          estimatedMonthlyUsd: 150,
          savingsVsCurrentUsd: 4250,
          savingsVsCurrentPct: 96.6,
          sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
          verifiedAt: "2026-12-21",
          rationale: "Tier 2 for Chat.",
        },
      ],
      assumptions: ["Published rates verified."],
    },
  ],
  assumptions: ["Deterministic calculation."],
  methodologySteps: ["1. Baseline", "2. Model right-sizing"],
  qualityRequirementSummary: {
    must_stay_frontier: 0,
    good_enough: 1,
    cheapest_that_works: 0,
  },
};

describe("Frontend Components", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("adds and removes workload lines and persists changes to localStorage", async () => {
    const user = userEvent.setup();
    render(<WorkloadAnalyzer />);

    expect(screen.getByText(/Workload lines \(1\/15\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /add workload line/i }));
    expect(screen.getByText(/Workload lines \(2\/15\)/i)).toBeInTheDocument();

    await waitFor(() => {
      const saved = window.localStorage.getItem("tokenpilot:workloads:v1");
      expect(saved).toBeTruthy();
      expect(JSON.parse(saved!)).toHaveLength(2);
    });

    await user.click(screen.getByRole("button", { name: /remove workload line 2/i }));
    expect(screen.getByText(/Workload lines \(1\/15\)/i)).toBeInTheDocument();
  });

  it("restores saved workloads from localStorage on reload", () => {
    window.localStorage.setItem(
      "tokenpilot:workloads:v1",
      JSON.stringify([
        {
          id: "restored-1",
          label: "Restored Support Bot",
          provider: "anthropic",
          modelId: "claude-sonnet-5-5",
          monthlyRequests: 25000,
          avgInputTokens: 1200,
          avgOutputTokens: 300,
          taskType: "rag_qa",
          qualityRequirement: "good_enough",
          repeatedPrefixPct: 45,
          batchEligiblePct: 10,
        },
      ])
    );

    render(<WorkloadAnalyzer />);
    expect(screen.getByDisplayValue("Restored Support Bot")).toBeInTheDocument();
  });

  it("validates negative monthly requests before submitting", async () => {
    const user = userEvent.setup();
    render(<WorkloadAnalyzer />);

    const reqInput = screen.getByLabelText(/monthly requests/i);
    fireEvent.change(reqInput, { target: { value: "-100" } });
    await user.click(screen.getByRole("button", { name: /calculate deterministic savings/i }));

    expect(
      await screen.findByText(/please fix the highlighted fields/i)
    ).toBeInTheDocument();
  });

  it("copies share link URL to clipboard and updates button confirmation", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(<CopyShareLink url="https://tokenpilot.example/share/abc123def456" />);
    await user.click(screen.getByRole("button", { name: /copy share link/i }));

    expect(writeText).toHaveBeenCalledWith("https://tokenpilot.example/share/abc123def456");
    expect(await screen.findByText(/copied link/i)).toBeInTheDocument();
  });

  it("renders ReportDashboard KPIs, top 3 alternatives, and Meterline committed-capacity callout", () => {
    render(
      <ReportDashboard
        report={MOCK_REPORT}
        mode="owner"
        reportId="11111111-1111-4111-8111-111111111111"
        persisted={false}
      />
    );

    expect(
      screen.getByText(/High-impact opportunity: Meterline committed capacity/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Top 3 eligible model alternatives/i)).toBeInTheDocument();
    expect(screen.getByText(/Calculation methodology & assumptions/i)).toBeInTheDocument();
  });

  it("shows AI intake not configured callout on 503 MISSING_API_KEY without disabling calculation", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            code: "MISSING_API_KEY",
            error:
              'No server API key is configured for AI provider "openai". Please enter your workload manually below.',
          }),
          { status: 503, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    render(<WorkloadAnalyzer />);
    await user.click(screen.getByRole("button", { name: /use example prompt/i }));
    await user.click(screen.getByRole("button", { name: /extract workload lines/i }));

    expect(await screen.findByText(/ai intake not configured/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /calculate deterministic savings/i })
    ).toBeEnabled();
  });

  it("handles non-JSON 500 responses gracefully in AI intake and report calculation", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response("<html>500 Internal Server Error</html>", {
            status: 500,
            headers: { "Content-Type": "text/html" },
          })
        )
      )
    );

    render(<WorkloadAnalyzer />);
    await user.click(screen.getByRole("button", { name: /use example prompt/i }));
    await user.click(screen.getByRole("button", { name: /extract workload lines/i }));
    expect(
      await screen.findByText(/the api returned an unexpected server error/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /calculate deterministic savings/i }));
    expect(
      await screen.findAllByText(/the api returned an unexpected server error/i)
    ).toHaveLength(2);
  });
});
