"use client";

import * as React from "react";
import Link from "next/link";
import { Mail, Loader2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Input, Label, Select } from "@/components/ui/field";
import { CopyShareLink } from "@/components/share/copy-share-link";
import { SPEND_BANDS, SPEND_BAND_LABELS } from "@/lib/schemas/workload";

export function SaveReportPanel({
  reportId,
  persisted,
}: {
  reportId: string;
  persisted: boolean;
}) {
  const [email, setEmail] = React.useState("");
  const [companyName, setCompanyName] = React.useState("");
  const [role, setRole] = React.useState("");
  const [spendBand, setSpendBand] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [savedResult, setSavedResult] = React.useState<{
    shareUrl: string;
    publicSlug: string;
    duplicate: boolean;
    emailSent: boolean;
    emailStatus: string;
  } | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!persisted) {
      setError(
        "This report is running in stateless preview mode because Supabase credentials are not configured in this environment."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/reports/${reportId}/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          companyName,
          role,
          spendBand: spendBand || undefined,
          makePublic: true,
        }),
      });
      const data = (await res.json()) as {
        saved?: boolean;
        duplicate?: boolean;
        publicSlug?: string;
        shareUrl?: string;
        emailSent?: boolean;
        emailStatus?: string;
        error?: string;
      };
      if (!res.ok || !data.shareUrl || !data.publicSlug) {
        setError(data.error ?? "Unable to save report. Please check your inputs.");
        return;
      }
      setSavedResult({
        shareUrl: data.shareUrl,
        publicSlug: data.publicSlug,
        duplicate: Boolean(data.duplicate),
        emailSent: Boolean(data.emailSent),
        emailStatus: data.emailStatus ?? "unknown",
      });
    } catch {
      setError("Network error saving your report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      id="save-report"
      className="rounded-2xl border border-line bg-surface p-6 space-y-5"
    >
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Mail className="h-4 w-4 text-teal-accent" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-ink">
            Save report &amp; generate public share link
          </h2>
        </div>
        <p className="text-xs leading-relaxed text-ink-secondary">
          Receive a private 30-day reopen link by email and unlock a sanitized public URL
          (/share/...) that never exposes your email, company name, or access token.
        </p>
      </div>

      {!persisted ? (
        <Callout tone="warning" title="Database not configured in this environment">
          <p className="text-xs">
            Configure <span className="font-mono">SUPABASE_URL</span> and{" "}
            <span className="font-mono">SUPABASE_SERVICE_ROLE_KEY</span> (plus{" "}
            <span className="font-mono">RESEND_API_KEY</span> for email delivery) to enable
            persistent saving and public share links.
          </p>
        </Callout>
      ) : null}

      {savedResult ? (
        <Callout
          tone="success"
          title={
            savedResult.duplicate
              ? "Report updated & fresh share link ready"
              : "Report saved & public share link ready"
          }
        >
          <p className="text-xs text-ink-secondary">
            {savedResult.emailSent
              ? "We emailed your secure 30-day reopen link and public share URL."
              : "Report saved to PostgreSQL. Transactional email was not dispatched because RESEND_API_KEY is not configured or rejected the test sender."}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <CopyShareLink url={savedResult.shareUrl} />
            <Link
              href={`/share/${savedResult.publicSlug}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface-elevated px-3.5 text-xs font-medium text-ink hover:border-line-strong"
            >
              Open public report
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          <p className="mt-2 font-mono text-[11px] text-teal-accent break-all">
            {savedResult.shareUrl}
          </p>
        </Callout>
      ) : (
        <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="save-email">Work email *</Label>
            <Input
              id="save-email"
              type="email"
              required
              autoComplete="email"
              placeholder="alex@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="save-company">Company name (optional, kept private)</Label>
            <Input
              id="save-company"
              type="text"
              maxLength={120}
              placeholder="Acme Corp"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="save-role">Role (optional, kept private)</Label>
            <Input
              id="save-role"
              type="text"
              maxLength={100}
              placeholder="VP Engineering / Founder"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="save-spend-band">Monthly LLM spend band (optional)</Label>
            <Select
              id="save-spend-band"
              value={spendBand}
              onChange={(e) => setSpendBand(e.target.value)}
            >
              <option value="">Prefer not to say</option>
              {SPEND_BANDS.map((band) => (
                <option key={band} value={band}>
                  {SPEND_BAND_LABELS[band]}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex items-end">
            <Button
              type="submit"
              className="w-full"
              disabled={submitting || !persisted}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Saving report...
                </>
              ) : (
                "Email me this report"
              )}
            </Button>
          </div>
        </form>
      )}

      {error ? (
        <Callout tone="error">
          <p className="text-xs">{error}</p>
        </Callout>
      ) : null}
    </div>
  );
}
