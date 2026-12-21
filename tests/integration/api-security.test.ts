import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET as healthGET } from "@/app/api/health/route";
import { POST as intakePOST } from "@/app/api/intake/route";
import { POST as reportsPOST } from "@/app/api/reports/route";
import { GET as reportGET } from "@/app/api/reports/[id]/route";
import { POST as saveReportPOST } from "@/app/api/reports/[id]/save/route";
import {
  generateSecureToken,
  sanitizePublicLabel,
  sha256Hex,
  timingSafeEqualHex,
} from "@/lib/security/tokens";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  priceAlertRequestSchema,
  saveReportRequestSchema,
} from "@/lib/schemas/workload";

describe("Backend & Security Controls", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");
  });

  it("health endpoint reports status without exposing any secret values", async () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-super-secret-value");
    const res = await healthGET();
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(text).not.toContain("sk-super-secret-value");
    const json = JSON.parse(text) as { status: string; capabilities: { aiIntake: string } };
    expect(json.status).toBe("ok");
    expect(json.capabilities.aiIntake).toBe("configured");
  });

  it("hashes tokens deterministically and compares in constant time", () => {
    const raw = generateSecureToken(32);
    expect(raw.length).toBeGreaterThanOrEqual(40);
    const hashA = sha256Hex(raw);
    const hashB = sha256Hex(raw);
    expect(timingSafeEqualHex(hashA, hashB)).toBe(true);
    expect(timingSafeEqualHex(hashA, sha256Hex("tampered"))).toBe(false);
  });

  it("sanitizes emails and URLs from public workload labels", () => {
    const cleaned = sanitizePublicLabel("Billing bot for alice@acme.com via https://internal.acme.co/api");
    expect(cleaned).not.toContain("alice@acme.com");
    expect(cleaned).not.toContain("https://internal.acme.co");
    expect(cleaned).toContain("[redacted]");
  });

  it("rejects invalid email addresses in save-report and price-alert schemas", () => {
    expect(saveReportRequestSchema.safeParse({ email: "not-an-email" }).success).toBe(false);
    expect(priceAlertRequestSchema.safeParse({ email: "bad@" }).success).toBe(false);
    expect(
      saveReportRequestSchema.safeParse({
        email: "founder@example.com",
        companyName: "Example Inc",
        spendBand: "2500_to_10000",
      }).success
    ).toBe(true);
  });

  it("enforces per-IP rate limiting inside the configured window", async () => {
    const id = `test-ip-${Date.now()}`;
    const r1 = await checkRateLimit({ namespace: "test_rl", identifier: id, maxRequests: 2, windowSeconds: 60 });
    const r2 = await checkRateLimit({ namespace: "test_rl", identifier: id, maxRequests: 2, windowSeconds: 60 });
    const r3 = await checkRateLimit({ namespace: "test_rl", identifier: id, maxRequests: 2, windowSeconds: 60 });
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
  });

  it("rejects invalid UUID on GET /api/reports/[id]", async () => {
    const req = new NextRequest("http://localhost:3000/api/reports/not-a-uuid");
    const res = await reportGET(req, { params: Promise.resolve({ id: "not-a-uuid" }) });
    expect(res.status).toBe(400);
  });

  it("rejects save-report gracefully when database is unconfigured", async () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const req = new NextRequest(`http://localhost:3000/api/reports/${id}/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "user@example.com" }),
    });
    const res = await saveReportPOST(req, { params: Promise.resolve({ id }) });
    expect(res.status).toBe(503);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe("DATABASE_NOT_CONFIGURED");
  });

  it("validates short input on POST /api/intake", async () => {
    const req = new NextRequest("http://localhost:3000/api/intake", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.10",
      },
      body: JSON.stringify({ description: "too short" }),
    });
    const res = await intakePOST(req);
    expect(res.status).toBe(400);
  });

  it("returns honest persisted=false deterministic report when Supabase is unconfigured", async () => {
    const req = new NextRequest("http://localhost:3000/api/reports", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.11",
      },
      body: JSON.stringify({
        inputSource: "manual",
        lines: [
          {
            id: "l1",
            label: "Contact alice@secret.io support",
            provider: "openai",
            modelId: "gpt-6.3-astra",
            monthlyRequests: 10000,
            avgInputTokens: 1500,
            avgOutputTokens: 300,
            taskType: "chat",
            qualityRequirement: "good_enough",
            repeatedPrefixPct: 50,
            batchEligiblePct: 0,
          },
        ],
      }),
    });
    const res = await reportsPOST(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      persisted: boolean;
      calculation: { lines: Array<{ label: string }>; monthlySavingsUsd: number };
    };
    expect(json.persisted).toBe(false);
    expect(json.calculation.monthlySavingsUsd).toBeGreaterThan(0);
    expect(json.calculation.lines[0]?.label).not.toContain("alice@secret.io");
  });

  it("rejects negative monthly requests on POST /api/reports", async () => {
    const req = new NextRequest("http://localhost:3000/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lines: [
          {
            id: "bad",
            label: "Invalid",
            provider: "openai",
            modelId: "gpt-6.3-astra",
            monthlyRequests: -50,
            avgInputTokens: 100,
            avgOutputTokens: 100,
            taskType: "chat",
            qualityRequirement: "good_enough",
            repeatedPrefixPct: 0,
            batchEligiblePct: 0,
          },
        ],
      }),
    });
    const res = await reportsPOST(req);
    expect(res.status).toBe(400);
  });
});
