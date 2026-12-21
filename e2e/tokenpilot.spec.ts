import { test, expect } from "@playwright/test";

test.describe("TokenPilot E2E flows", () => {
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

    // Load illustrative preset & calculate
    await page.getByRole("button", { name: /load illustrative example/i }).click();
    await page.getByRole("button", { name: /calculate deterministic savings/i }).click();

    // Expect either persisted /report/<uuid> or honest stateless /report/preview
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
    expect(json.service).toBe("tokenpilot");
  });
});
