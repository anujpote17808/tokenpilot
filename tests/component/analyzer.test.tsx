import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { WorkloadAnalyzer } from "@/components/analyzer/workload-analyzer";
import { CopyShareLink } from "@/components/share/copy-share-link";
import { ReportDashboard } from "@/components/report/report-dashboard";
import { calculateReport } from "@/lib/cost-engine";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/analyze",
}));

describe("Frontend Components", () => {
  beforeEach(() => {
    window.localStorage.clear();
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
    const report = calculateReport([
      {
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
    ]);

    render(
      <ReportDashboard
        report={report}
        mode="owner"
        reportId="11111111-1111-4111-8111-111111111111"
        persisted={false}
      />
    );

    expect(screen.getByText(/High-impact opportunity: Meterline committed capacity/i)).toBeInTheDocument();
    expect(screen.getByText(/Top 3 eligible model alternatives/i)).toBeInTheDocument();
    expect(screen.getByText(/Calculation methodology & assumptions/i)).toBeInTheDocument();
  });
});
