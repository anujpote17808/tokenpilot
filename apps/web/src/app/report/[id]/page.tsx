import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Lock, ArrowLeft } from "lucide-react";
import { OWNER_COOKIE_NAME, reportIdParamSchema } from "@tokenpilot/shared";
import { ReportDashboard } from "@/features/report/report-dashboard";
import { ApiClientError, apiClient } from "@/services/api-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cost Optimization Report",
  robots: { index: false, follow: false },
};

export default async function ReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { id } = await params;
  const { token } = await searchParams;

  if (!reportIdParamSchema.safeParse({ id }).success) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-ink">Invalid report link</h1>
        <p className="text-sm text-ink-secondary">
          The requested report identifier is not valid.
        </p>
        <Link
          href="/analyze"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-teal-accent px-5 text-sm font-semibold text-[#041215]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Analyzer
        </Link>
      </div>
    );
  }

  const cookieStore = await cookies();
  const ownerCookie = cookieStore.get(OWNER_COOKIE_NAME)?.value;
  const cookieHeader = ownerCookie
    ? `${OWNER_COOKIE_NAME}=${encodeURIComponent(ownerCookie)}`
    : undefined;

  let report: Awaited<ReturnType<typeof apiClient.getReportById>> | null = null;
  let fetchError: unknown = null;
  try {
    report = await apiClient.getReportById(id, token, { cookieHeader });
  } catch (err) {
    fetchError = err;
  }

  if (report) {
    const origin = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? "";
    const shareUrl = report.isPublic ? `${origin}/share/${report.publicSlug}` : undefined;

    return (
      <ReportDashboard
        report={report.calculation}
        mode="owner"
        reportId={report.id}
        shareUrl={shareUrl}
        persisted
      />
    );
  }

  if (fetchError instanceof ApiClientError && fetchError.code === "DATABASE_NOT_CONFIGURED") {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-ink">Database not configured</h1>
        <p className="text-sm text-ink-secondary">
          Persistent report retrieval requires Supabase credentials on the API server.
          You can still run deterministic stateless analyses in the analyzer.
        </p>
        <Link
          href="/analyze"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-teal-accent px-5 text-sm font-semibold text-[#041215]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Run New Analysis
        </Link>
      </div>
    );
  }

  const tokenExpired =
    fetchError instanceof ApiClientError && fetchError.code === "TOKEN_EXPIRED";
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-surface text-amber-accent">
        <Lock className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="text-2xl font-semibold text-ink">
        {tokenExpired ? "Access link expired" : "Private report"}
      </h1>
      <p className="text-sm text-ink-secondary">
        {tokenExpired
          ? "This 30-day access link has expired. Run a new analysis to generate a fresh report."
          : "This report requires the original browser session or a valid expiring email access link."}
      </p>
      <Link
        href="/analyze"
        className="inline-flex h-10 items-center gap-2 rounded-lg bg-teal-accent px-5 text-sm font-semibold text-[#041215]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Run New Analysis
      </Link>
    </div>
  );
}
