import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { shareSlugParamSchema } from "@tokenpilot/shared";
import { ReportDashboard } from "@/features/report/report-dashboard";
import { apiClient } from "@/services/api-client";
import { formatPercent, formatUsd } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  if (!shareSlugParamSchema.safeParse({ slug }).success) {
    return { title: "Shared Report — TokenPilot" };
  }

  try {
    const report = await apiClient.getPublicShareReport(slug);
    const calc = report.calculation;
    const title = `${formatUsd(calc.monthlySavingsUsd)}/mo LLM savings (${formatPercent(calc.savingsPct)})`;
    const description = `Deterministic AI cost optimization report across ${calc.lines.length} workload(s): ${formatUsd(calc.currentMonthlyUsd)}/mo baseline → ${formatUsd(calc.optimizedMonthlyUsd)}/mo optimized (${formatUsd(calc.annualSavingsUsd, { decimals: 0 })}/yr savings).`;

    return {
      title,
      description,
      openGraph: {
        type: "article",
        title: `TokenPilot Report: ${title}`,
        description,
      },
      twitter: {
        card: "summary_large_image",
        title: `TokenPilot Report: ${title}`,
        description,
      },
    };
  } catch {
    return { title: "Report Not Found — TokenPilot" };
  }
}

export default async function ShareReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  if (!shareSlugParamSchema.safeParse({ slug }).success) {
    notFound();
  }

  let report: Awaited<ReturnType<typeof apiClient.getPublicShareReport>> | null = null;
  try {
    report = await apiClient.getPublicShareReport(slug);
  } catch {
    report = null;
  }

  if (!report) {
    notFound();
  }

  const origin = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? "";
  const shareUrl = `${origin}/share/${report.publicSlug}`;

  return (
    <ReportDashboard
      report={report.calculation}
      mode="public_share"
      shareUrl={shareUrl}
      persisted
    />
  );
}
