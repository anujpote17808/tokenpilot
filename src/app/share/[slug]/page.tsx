import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportDashboard } from "@/components/report/report-dashboard";
import { isDatabaseConfigured } from "@/lib/db/supabase";
import { getPublicReportBySlug } from "@/lib/db/reports";
import { formatPercent, formatUsd } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  if (!isDatabaseConfigured()) {
    return { title: "Shared Report — TokenPilot" };
  }

  const report = await getPublicReportBySlug(slug);
  if (!report) {
    return { title: "Report Not Found — TokenPilot" };
  }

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
}

export default async function ShareReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  if (!/^[a-zA-Z0-9]{8,24}$/.test(slug) || !isDatabaseConfigured()) {
    notFound();
  }

  const report = await getPublicReportBySlug(slug);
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
