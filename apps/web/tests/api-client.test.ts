import { describe, it, expect, vi, beforeEach } from "vitest";
import { ApiClientError, apiClient, getApiBaseUrl } from "@/services/api-client";

describe("Centralized API client", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("uses environment-based URL for backend communication", () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.tokenpilot.example/");
    expect(getApiBaseUrl()).toBe("https://api.tokenpilot.example");
  });

  it("retries safe GET requests on transient 503 and succeeds", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ code: "PROVIDER_ERROR", error: "temporary" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: "ok",
            service: "tokenpilot-api",
            timestamp: "2026-12-21T00:00:00.000Z",
            capabilities: { database: "missing_env", aiIntake: "missing_env", email: "missing_env" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const res = await apiClient.getHealth({ retries: 1 });
    expect(res.service).toBe("tokenpilot-api");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("surfaces typed ApiClientError for non-OK JSON responses without retrying POST", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          code: "MISSING_API_KEY",
          error: "No API key configured.",
          requestId: "req-123",
        }),
        { status: 503, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      apiClient.extractIntake("We run 40,000 requests per month on GPT.")
    ).rejects.toMatchObject({
      name: "ApiClientError",
      status: 503,
      code: "MISSING_API_KEY",
      requestId: "req-123",
    } satisfies Partial<ApiClientError>);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
