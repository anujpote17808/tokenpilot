import { Resend } from "resend";
import { formatPercent, formatUsd } from "@/lib/utils";

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export interface SendReportEmailParams {
  to: string;
  currentMonthlyUsd: number;
  optimizedMonthlyUsd: number;
  monthlySavingsUsd: number;
  annualSavingsUsd: number;
  savingsPct: number;
  accessUrl: string;
  shareUrl: string;
}

export async function sendSavedReportEmail(
  params: SendReportEmailParams
): Promise<{ sent: boolean; id?: string; reason?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, reason: "EMAIL_NOT_CONFIGURED" };
  }

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() || "TokenPilot by Meterline <onboarding@resend.dev>";

  const resend = new Resend(apiKey);
  const subject = `Your TokenPilot LLM Cost Report — ${formatUsd(params.monthlySavingsUsd)}/mo modeled savings`;

  const text = [
    "TokenPilot by Meterline — Saved Cost Optimization Report",
    "",
    `Current monthly spend: ${formatUsd(params.currentMonthlyUsd)}`,
    `Optimized monthly spend: ${formatUsd(params.optimizedMonthlyUsd)}`,
    `Modeled monthly savings: ${formatUsd(params.monthlySavingsUsd)} (${formatPercent(params.savingsPct)})`,
    `Modeled annual savings: ${formatUsd(params.annualSavingsUsd, { decimals: 0 })}`,
    "",
    `Open your full report (expires in 30 days): ${params.accessUrl}`,
    `Public privacy-safe share link (no email or company exposed): ${params.shareUrl}`,
    "",
    "All calculations are deterministic using published provider pricing verified on 2026-12-21.",
  ].join("\n");

  const html = `
    <div style="font-family: Inter, system-ui, -apple-system, sans-serif; background:#07111A; color:#ECF4F5; padding:32px; border-radius:12px;">
      <p style="font-size:12px; letter-spacing:0.1em; text-transform:uppercase; color:#2DD4BF; margin:0 0 8px;">TokenPilot by Meterline</p>
      <h1 style="font-size:22px; margin:0 0 16px; color:#ECF4F5;">Your LLM Cost Optimization Report</h1>
      <table style="width:100%; border-collapse:collapse; margin:16px 0 24px; background:#0C1B24; border:1px solid rgba(148,179,190,0.2); border-radius:8px;">
        <tr>
          <td style="padding:12px 16px; color:#9BB2B9; font-size:13px;">Current monthly spend</td>
          <td style="padding:12px 16px; color:#ECF4F5; font-size:14px; font-weight:600; text-align:right;">${formatUsd(params.currentMonthlyUsd)}</td>
        </tr>
        <tr>
          <td style="padding:12px 16px; color:#9BB2B9; font-size:13px;">Optimized monthly spend</td>
          <td style="padding:12px 16px; color:#2DD4BF; font-size:14px; font-weight:600; text-align:right;">${formatUsd(params.optimizedMonthlyUsd)}</td>
        </tr>
        <tr>
          <td style="padding:12px 16px; color:#10B981; font-size:13px;">Modeled monthly savings</td>
          <td style="padding:12px 16px; color:#10B981; font-size:16px; font-weight:700; text-align:right;">${formatUsd(params.monthlySavingsUsd)} (${formatPercent(params.savingsPct)})</td>
        </tr>
        <tr>
          <td style="padding:12px 16px; color:#9BB2B9; font-size:13px;">Modeled annual savings</td>
          <td style="padding:12px 16px; color:#ECF4F5; font-size:14px; font-weight:600; text-align:right;">${formatUsd(params.annualSavingsUsd, { decimals: 0 })}</td>
        </tr>
      </table>
      <p style="margin:0 0 16px;">
        <a href="${params.accessUrl}" style="display:inline-block; background:#2DD4BF; color:#041215; text-decoration:none; font-weight:600; font-size:14px; padding:10px 18px; border-radius:8px;">Open Full Report</a>
      </p>
      <p style="font-size:13px; color:#9BB2B9; margin:0 0 6px;">Public share link (excludes email, company name, and access tokens):</p>
      <p style="font-size:12px; color:#2DD4BF; word-break:break-all; margin:0 0 24px;">${params.shareUrl}</p>
      <p style="font-size:11px; color:#6B848C; margin:0;">This link expires in 30 days. Independent Credex internship assignment project (Meterline is fictional).</p>
    </div>
  `;

  try {
    const response = await resend.emails.send({
      from,
      to: params.to,
      subject,
      text,
      html,
    });
    if (response.error) {
      return { sent: false, reason: response.error.message };
    }
    return { sent: true, id: response.data?.id };
  } catch {
    return { sent: false, reason: "EMAIL_DELIVERY_FAILED" };
  }
}
