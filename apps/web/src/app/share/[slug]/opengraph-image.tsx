import { ImageResponse } from "next/og";
import { shareSlugParamSchema } from "@tokenpilot/shared";
import { apiClient } from "@/services/api-client";
import { formatPercent, formatUsd } from "@/lib/utils";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function ShareOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let monthlySavings = "$0.00";
  let annualSavings = "$0";
  let currentSpend = "$0.00";
  let optimizedSpend = "$0.00";
  let savingsPct = "0%";
  let linesCount = 0;

  if (shareSlugParamSchema.safeParse({ slug }).success) {
    try {
      const report = await apiClient.getPublicShareReport(slug);
      const calc = report.calculation;
      monthlySavings = formatUsd(calc.monthlySavingsUsd);
      annualSavings = formatUsd(calc.annualSavingsUsd, { decimals: 0 });
      currentSpend = formatUsd(calc.currentMonthlyUsd);
      optimizedSpend = formatUsd(calc.optimizedMonthlyUsd);
      savingsPct = formatPercent(calc.savingsPct);
      linesCount = calc.lines.length;
    } catch {
      // Render neutral card when unavailable
    }
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: "linear-gradient(135deg, #07111A 0%, #0A221D 100%)",
          color: "#ECF4F5",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                border: "2px solid #2DD4BF",
                background: "#0C1B24",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#2DD4BF",
                fontWeight: 700,
                fontSize: "20px",
              }}
            >
              T
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "24px", fontWeight: 700 }}>TokenPilot</span>
              <span style={{ fontSize: "13px", color: "#6B848C", letterSpacing: "0.1em" }}>
                BY METERLINE
              </span>
            </div>
          </div>
          <div
            style={{
              border: "1px solid rgba(45,212,191,0.4)",
              background: "rgba(45,212,191,0.1)",
              color: "#2DD4BF",
              padding: "8px 18px",
              borderRadius: "999px",
              fontSize: "16px",
              fontWeight: 600,
            }}
          >
            {savingsPct} Modeled Savings
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <span style={{ fontSize: "20px", color: "#9BB2B9" }}>
            Deterministic LLM Cost Optimization Report ({linesCount} workload
            {linesCount === 1 ? "" : "s"})
          </span>
          <span style={{ fontSize: "76px", fontWeight: 700, color: "#10B981", lineHeight: 1.05 }}>
            {monthlySavings}/mo saved
          </span>
          <span style={{ fontSize: "26px", color: "#ECF4F5" }}>
            {annualSavings} annualized · Zero private data exposed
          </span>
        </div>

        <div style={{ display: "flex", gap: "24px" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              background: "#0C1B24",
              border: "1px solid rgba(148,179,190,0.22)",
              borderRadius: "16px",
              padding: "20px 28px",
              minWidth: "240px",
            }}
          >
            <span style={{ fontSize: "16px", color: "#6B848C" }}>Current / mo</span>
            <span style={{ fontSize: "34px", fontWeight: 700 }}>{currentSpend}</span>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              background: "#0C1B24",
              border: "1px solid rgba(45,212,191,0.35)",
              borderRadius: "16px",
              padding: "20px 28px",
              minWidth: "240px",
            }}
          >
            <span style={{ fontSize: "16px", color: "#2DD4BF" }}>Optimized / mo</span>
            <span style={{ fontSize: "34px", fontWeight: 700, color: "#2DD4BF" }}>
              {optimizedSpend}
            </span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
