import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import {
  checkRateLimit,
  resetMemoryRateLimitsForTests,
} from "../src/middleware/rate-limit.js";
import {
  generateSecureToken,
  sanitizePublicLabel,
  sha256Hex,
  timingSafeEqualHex,
} from "../src/utils/tokens.js";
import * as reportsRepo from "../src/database/reports.repository.js";
import * as emailService from "../src/services/email.js";
import { calculateReport } from "@tokenpilot/cost-engine";
import {
  OWNER_COOKIE_NAME,
  priceAlertRequestSchema,
  saveReportRequestSchema,
} from "@tokenpilot/shared";

const SAMPLE_LINE = {
  id: "line-1",
  label: "Contact alice@secret.io support",
  provider: "openai" as const,
  modelId: "gpt-6.3-astra",
  monthlyRequests: 40_000,
  avgInputTokens: 2_800,
  avgOutputTokens: 380,
  taskType: "chat" as const,
  qualityRequirement: "good_enough" as const,
  repeatedPrefixPct: 65,
  batchEligiblePct: 0,
};

describe("Fastify API — Integration & Security Controls", () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    resetMemoryRateLimitsForTests();
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("RESEND_API_KEY", "");
    app = await buildApp({ logger: false });
  });

  afterEach(async () => {
    await app.close();
  });

  it("health & readiness endpoints report status without exposing any secret values", async () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-super-secret-value");
    const healthRes = await app.inject({ method: "GET", url: "/api/health" });
    expect(healthRes.statusCode).toBe(200);
    expect(healthRes.body).not.toContain("sk-super-secret-value");
    expect(healthRes.headers["x-request-id"]).toBeTruthy();
    expect(healthRes.headers["x-content-type-options"]).toBe("nosniff");
    const health = healthRes.json() as {
      status: string;
      service: string;
      capabilities: { aiIntake: string };
    };
    expect(health.status).toBe("ok");
    expect(health.service).toBe("tokenpilot-api");
    expect(health.capabilities.aiIntake).toBe("configured");

    const readyRes = await app.inject({ method: "GET", url: "/api/ready" });
    expect(readyRes.statusCode).toBe(200);
    const ready = readyRes.json() as { status: string; checks: { modelCount: number } };
    expect(ready.status).toBe("ready");
    expect(ready.checks.modelCount).toBeGreaterThan(0);
  });

  it("pricing endpoint returns verified catalog metadata for all 6 providers", async () => {
    const res = await app.inject({ method: "GET", url: "/api/pricing" });
    expect(res.statusCode).toBe(200);
    const json = res.json() as {
      pricingSnapshotTag: string;
      providers: string[];
      modelCount: number;
      models: unknown[];
    };
    expect(json.pricingSnapshotTag).toBe("2026-12-v1");
    expect(new Set(json.providers)).toEqual(
      new Set(["openai", "anthropic", "google", "mistral", "deepseek", "together"])
    );
    expect(json.models.length).toBe(json.modelCount);
  });

  it("returns 404 JSON with requestId for unknown API routes", async () => {
    const res = await app.inject({ method: "GET", url: "/api/does-not-exist" });
    expect(res.statusCode).toBe(404);
    const json = res.json() as { code: string; requestId: string };
    expect(json.code).toBe("NOT_FOUND");
    expect(json.requestId).toBeTruthy();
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
    const cleaned = sanitizePublicLabel(
      "Billing bot for alice@acme.com via https://internal.acme.co/api"
    );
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
    const r1 = await checkRateLimit({
      namespace: "test_rl",
      identifier: id,
      maxRequests: 2,
      windowSeconds: 60,
    });
    const r2 = await checkRateLimit({
      namespace: "test_rl",
      identifier: id,
      maxRequests: 2,
      windowSeconds: 60,
    });
    const r3 = await checkRateLimit({
      namespace: "test_rl",
      identifier: id,
      maxRequests: 2,
      windowSeconds: 60,
    });
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
  });

  it("enforces HTTP 429 rate limiting on POST /api/intake", async () => {
    for (let i = 0; i < 10; i++) {
      await app.inject({
        method: "POST",
        url: "/api/intake",
        headers: { "x-forwarded-for": "203.0.113.55" },
        payload: { description: "short" },
      });
    }
    const blocked = await app.inject({
      method: "POST",
      url: "/api/intake",
      headers: { "x-forwarded-for": "203.0.113.55" },
      payload: {
        description: "We run 40,000 support chat requests per month using a GPT-class model.",
      },
    });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.headers["retry-after"]).toBeTruthy();
    expect((blocked.json() as { code: string }).code).toBe("RATE_LIMITED");
  });

  it("validates short input on POST /api/intake", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/intake",
      headers: { "x-forwarded-for": "198.51.100.10" },
      payload: { description: "too short" },
    });
    expect(res.statusCode).toBe(400);
    expect((res.json() as { code: string }).code).toBe("VALIDATION_ERROR");
  });

  it("returns 503 MISSING_API_KEY JSON in production when AI key and session secret are unset", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_SESSION_SECRET", "");
    vi.stubEnv("IP_HASH_SALT", "");
    vi.stubEnv("AI_PROVIDER", "openai");
    vi.stubEnv("OPENAI_API_KEY", "");

    const res = await app.inject({
      method: "POST",
      url: "/api/intake",
      headers: { "x-forwarded-for": "198.51.100.26" },
      payload: {
        description: "We run 40,000 support chat requests per month using a GPT-class model.",
      },
    });
    expect(res.statusCode).toBe(503);
    const json = res.json() as { code: string; error: string };
    expect(json.code).toBe("MISSING_API_KEY");
    expect(json.error).toMatch(/manual/i);
  });

  it("returns honest persisted=false deterministic report and sanitizes labels", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/reports",
      headers: { "x-forwarded-for": "198.51.100.11" },
      payload: { inputSource: "manual", lines: [SAMPLE_LINE] },
    });
    expect(res.statusCode).toBe(200);
    const json = res.json() as {
      persisted: boolean;
      id: string;
      calculation: {
        lines: Array<{
          label: string;
          baselineMonthlyUsd: number;
          optimizedMonthlyUsd: number;
          levers: Array<{ monthlySavingsUsd: number }>;
        }>;
        monthlySavingsUsd: number;
      };
    };
    expect(json.persisted).toBe(false);
    expect(json.id).toBe("preview");
    expect(json.calculation.monthlySavingsUsd).toBeGreaterThan(0);
    expect(json.calculation.lines[0]?.label).not.toContain("alice@secret.io");

    // Verify no double-counting invariant end-to-end
    const line = json.calculation.lines[0]!;
    const sumLevers = line.levers.reduce((s, l) => s + l.monthlySavingsUsd, 0);
    expect(line.baselineMonthlyUsd - sumLevers).toBeCloseTo(line.optimizedMonthlyUsd, 6);
  });

  it("returns stateless preview report in production when APP_SESSION_SECRET and Supabase are unset", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_SESSION_SECRET", "");
    vi.stubEnv("IP_HASH_SALT", "");

    const res = await app.inject({
      method: "POST",
      url: "/api/reports",
      headers: { "x-forwarded-for": "198.51.100.25" },
      payload: { inputSource: "manual", lines: [SAMPLE_LINE] },
    });
    expect(res.statusCode).toBe(200);
    const json = res.json() as { persisted: boolean; id: string };
    expect(json.persisted).toBe(false);
    expect(json.id).toBe("preview");
  });

  it("rejects negative monthly requests on POST /api/reports", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/reports",
      payload: { lines: [{ ...SAMPLE_LINE, monthlyRequests: -50 }] },
    });
    expect(res.statusCode).toBe(400);
    expect((res.json() as { code: string }).code).toBe("VALIDATION_ERROR");
  });

  it("rejects invalid UUID on GET /api/reports/:id and invalid slug on GET /api/share/:slug", async () => {
    const badId = await app.inject({ method: "GET", url: "/api/reports/not-a-uuid" });
    expect(badId.statusCode).toBe(400);
    expect((badId.json() as { code: string }).code).toBe("INVALID_ID");

    const badSlug = await app.inject({ method: "GET", url: "/api/share/bad!" });
    expect(badSlug.statusCode).toBe(400);
    expect((badSlug.json() as { code: string }).code).toBe("INVALID_SLUG");
  });

  it("enforces unauthorized cross-user access and expired token rejection on GET /api/reports/:id", async () => {
    vi.stubEnv("SUPABASE_URL", "https://mock.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "mock-service-role-key");
    const reportId = "11111111-1111-4111-8111-111111111111";

    vi.spyOn(reportsRepo, "getReportByIdForOwner").mockResolvedValueOnce({
      authorized: false,
      report: null,
      tokenExpired: false,
    });
    const unauth = await app.inject({
      method: "GET",
      url: `/api/reports/${reportId}`,
      cookies: { [OWNER_COOKIE_NAME]: "other-users-cookie-token-1234567890" },
    });
    expect(unauth.statusCode).toBe(403);
    expect((unauth.json() as { code: string }).code).toBe("UNAUTHORIZED");

    vi.spyOn(reportsRepo, "getReportByIdForOwner").mockResolvedValueOnce({
      authorized: false,
      report: null,
      tokenExpired: true,
    });
    const expired = await app.inject({
      method: "GET",
      url: `/api/reports/${reportId}?token=expired-token-value`,
    });
    expect(expired.statusCode).toBe(410);
    expect((expired.json() as { code: string }).code).toBe("TOKEN_EXPIRED");
  });

  it("exposes strictly sanitized public report via GET /api/share/:slug", async () => {
    vi.stubEnv("SUPABASE_URL", "https://mock.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "mock-service-role-key");
    const calc = calculateReport([
      { ...SAMPLE_LINE, label: "Support assistant" },
    ]);

    vi.spyOn(reportsRepo, "getPublicReportBySlug").mockResolvedValueOnce({
      id: "22222222-2222-4222-8222-222222222222",
      publicSlug: "AbCdEf123456",
      isPublic: true,
      calculation: calc,
    });

    const res = await app.inject({ method: "GET", url: "/api/share/AbCdEf123456" });
    expect(res.statusCode).toBe(200);
    expect(res.body).not.toContain("owner_session_hash");
    expect(res.body).not.toContain("email");
    expect(res.body).not.toContain("company_name");

    vi.spyOn(reportsRepo, "getPublicReportBySlug").mockResolvedValueOnce(null);
    const missing = await app.inject({ method: "GET", url: "/api/share/MissingSlug99" });
    expect(missing.statusCode).toBe(404);
  });

  it("handles duplicate lead saves and email delivery failure gracefully", async () => {
    vi.stubEnv("SUPABASE_URL", "https://mock.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "mock-service-role-key");
    const reportId = "33333333-3333-4333-8333-333333333333";
    const calc = calculateReport([{ ...SAMPLE_LINE, label: "Support" }]);

    vi.spyOn(reportsRepo, "getReportByIdForOwner").mockResolvedValueOnce({
      authorized: true,
      report: { id: reportId, publicSlug: "ShareSlug123", isPublic: true, calculation: calc },
    });
    vi.spyOn(reportsRepo, "saveLeadAndIssueToken").mockResolvedValueOnce({
      duplicate: true,
      publicSlug: "ShareSlug123",
      rawAccessToken: "secret-raw-token-never-returned",
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    });
    vi.spyOn(emailService, "sendSavedReportEmail").mockResolvedValueOnce({
      sent: false,
      reason: "EMAIL_DELIVERY_FAILED",
    });

    const res = await app.inject({
      method: "POST",
      url: `/api/reports/${reportId}/save`,
      cookies: { [OWNER_COOKIE_NAME]: "valid-owner-session-token-1234567890" },
      payload: { email: "lead@example.com", companyName: "Secret Corp", makePublic: true },
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).not.toContain("secret-raw-token-never-returned");
    const json = res.json() as {
      saved: boolean;
      duplicate: boolean;
      emailSent: boolean;
      emailStatus: string;
      publicSlug: string;
    };
    expect(json.saved).toBe(true);
    expect(json.duplicate).toBe(true);
    expect(json.emailSent).toBe(false);
    expect(json.emailStatus).toBe("EMAIL_DELIVERY_FAILED");
    expect(json.publicSlug).toBe("ShareSlug123");
  });

  it("rejects save-report and alerts gracefully when database is unconfigured", async () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const saveRes = await app.inject({
      method: "POST",
      url: `/api/reports/${id}/save`,
      payload: { email: "user@example.com" },
    });
    expect(saveRes.statusCode).toBe(503);
    expect((saveRes.json() as { code: string }).code).toBe("DATABASE_NOT_CONFIGURED");

    const alertRes = await app.inject({
      method: "POST",
      url: "/api/alerts",
      payload: { email: "user@example.com", watchedProviders: ["openai"] },
    });
    expect(alertRes.statusCode).toBe(503);
    expect((alertRes.json() as { code: string }).code).toBe("DATABASE_NOT_CONFIGURED");
  });

  it("applies CORS headers strictly for allowed origins", async () => {
    const allowed = await app.inject({
      method: "GET",
      url: "/api/health",
      headers: { origin: "http://localhost:3000" },
    });
    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:3000");

    const disallowed = await app.inject({
      method: "GET",
      url: "/api/health",
      headers: { origin: "https://evil.example.com" },
    });
    expect(disallowed.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
