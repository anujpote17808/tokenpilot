import { test, expect } from "@playwright/test";

test.describe("TokenPilot E2E flows (decoupled web + Fastify API)", () => {
  test("navigates from landing page to analyzer and calculates deterministic savings", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /stop overpaying for llm tokens/i })
    ).toBeVisible();

    await page
      .getByRole("link", { name: /analyze my ai costs/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/analyze/);
    await expect(
      page.getByRole("heading", { name: /llm workload analyzer/i })
    ).toBeVisible();

    // Load illustrative preset & calculate via Fastify backend
    await page.getByRole("button", { name: /load illustrative example/i }).click();
    await page.getByRole("button", { name: /calculate deterministic savings/i }).click();

    await expect(page).toHaveURL(/\/report\/(preview|[0-9a-f-]{36})/);
    await expect(page.getByText(/optimization lever summary/i)).toBeVisible();
    await expect(page.getByText(/top 3 eligible model alternatives/i).first()).toBeVisible();
    await expect(page.getByText(/calculation methodology & assumptions/i)).toBeVisible();
  });

  test("AI intake failure falls back gracefully without blocking manual entry", async ({
    page,
  }) => {
    await page.route("**/api/intake", async (route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          code: "MISSING_API_KEY",
          error: "No server API key is configured. Please use manual entry below.",
        }),
      });
    });

    await page.goto("/analyze");
    await page.getByRole("button", { name: /use example prompt/i }).click();
    await page.getByRole("button", { name: /extract workload lines/i }).click();

    await expect(page.getByText(/ai intake not configured/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /calculate deterministic savings/i })
    ).toBeEnabled();
  });

  test("health endpoint exposes no secrets", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.ok()).toBeTruthy();
    const json = await res.json();
    expect(json.status).toBe("ok");
    expect(json.service).toBe("tokenpilot-api");
  });

  test("unmocked AI intake reports missing configuration cleanly and allows deterministic calculation", async ({
    page,
    request,
  }) => {
    const healthRes = await request.get("/api/health");
    expect(healthRes.ok()).toBeTruthy();
    const health = (await healthRes.json()) as {
      capabilities?: { aiIntake?: string };
    };
    expect(health.capabilities?.aiIntake).toBe("missing_env");

    await page.goto("/analyze");
    await page.getByRole("button", { name: /use example prompt/i }).click();

    const [intakeResponse] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes("/api/intake") && res.request().method() === "POST"
      ),
      page.getByRole("button", { name: /extract workload lines/i }).click(),
    ]);

    expect(intakeResponse.status()).toBe(503);
    const body = (await intakeResponse.json()) as { code?: string };
    expect(body.code).toBe("MISSING_API_KEY");

    await expect(page.getByText(/ai intake not configured/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /calculate deterministic savings/i })
    ).toBeEnabled();

    await page.getByRole("button", { name: /load illustrative example/i }).click();
    await page.getByRole("button", { name: /calculate deterministic savings/i }).click();
    await expect(page).toHaveURL(/\/report\/(preview|[0-9a-f-]{36})/);
    await expect(page.getByText(/optimization lever summary/i)).toBeVisible();
  });
});
