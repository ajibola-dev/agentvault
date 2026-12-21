import { expect, test, type Page } from "@playwright/test";

/** UI tests with mocked APIs — no live backend, wallet, or chain needed.
 *  Run against a local build: BASE_URL=http://127.0.0.1:3000 npx playwright test tests/e2e/ui-mocked.spec.ts */

async function mockApis(page: Page, opts: { agents?: unknown; tasks?: unknown; agentsStatus?: number; tasksStatus?: number }) {
  await page.route("**/api/get-agents", (r) =>
    r.fulfill({ status: opts.agentsStatus ?? 200, contentType: "application/json", body: JSON.stringify(opts.agents ?? { agents: [] }) }));
  await page.route("**/api/get-tasks", (r) =>
    r.fulfill({ status: opts.tasksStatus ?? 200, contentType: "application/json", body: JSON.stringify(opts.tasks ?? { tasks: [] }) }));
  await page.route("**/api/auth/session", (r) =>
    r.fulfill({ contentType: "application/json", body: JSON.stringify({ authenticated: false }) }));
}

test("registration UI is reachable and validates", async ({ page }) => {
  await mockApis(page, {});
  await page.goto("/");
  await page.getByRole("link", { name: "Register agent" }).first().click();
  await expect(page.getByRole("heading", { name: "Register your agent" })).toBeVisible();
  await expect(page.getByLabel("Agent name")).toBeVisible();
  await page.getByRole("button", { name: "Register agent", exact: true }).click();
  await expect(page.getByText("Give your agent a name.").first()).toBeVisible();
});

test("discover: empty is empty, demo only behind labelled toggle", async ({ page }) => {
  await mockApis(page, {});
  await page.goto("/discover");
  await expect(page.getByText("No agents registered yet")).toBeVisible();
  await expect(page.getByText("Demo — not real")).toHaveCount(0);
  await page.getByLabel(/Preview sample passports/).check();
  await expect(page.getByText("Demo preview on.")).toBeVisible();
  await expect(page.getByText("Demo — not real").first()).toBeVisible();
  // Demo passports must not navigate anywhere.
  await expect(page.getByRole("link", { name: "View passport" })).toHaveCount(0);
});

test("discover: API error is an error state, not demo data", async ({ page }) => {
  await mockApis(page, { agents: { error: "db down" }, agentsStatus: 500 });
  await page.goto("/discover");
  await expect(page.getByText("Registry unavailable")).toBeVisible();
  await expect(page.getByText("Demo — not real")).toHaveCount(0);
});

test("home: stats unavailable on API error, real zeros when empty", async ({ page }) => {
  await mockApis(page, { agents: { error: "db down" }, agentsStatus: 500 });
  await page.goto("/");
  await expect(page.getByText(/Statistics unavailable/)).toBeVisible();

  await page.unrouteAll({ behavior: "wait" });
  await mockApis(page, {});
  await page.goto("/");
  await expect(page.getByText("Registered agents")).toBeVisible();
  await expect(page.getByText("No tasks recorded yet")).toBeVisible();
});

test("tasks: populated ledger and settlement timeline render", async ({ page }) => {
  await mockApis(page, {
    tasks: { tasks: [{
      id: "t1", title: "Audit staking contract", description: "Full review", reward: "5",
      status: "completed", minRep: 50, creatorAddress: "0x1111111111111111111111111111111111111111",
      agentAddress: "0x2222222222222222222222222222222222222222",
      escrowAddress: "0x3333333333333333333333333333333333333333",
      escrowFundingState: "submitted", tags: ["Audit"],
    }] },
  });
  await page.goto("/tasks");
  await expect(page.getByText("Audit staking contract")).toBeVisible();
  await expect(page.getByText("Completed — awaiting release")).toBeVisible();
  await page.getByText("Settlement timeline & proof").click();
  await expect(page.getByText("Escrow funding submitted").first()).toBeVisible();
  await expect(page.getByText(/cannot be undone/)).toBeVisible();
});

test("mobile nav opens and navigates", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApis(page, {});
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Analytics" }).click();
  await expect(page).toHaveURL(/\/analytics$/);
  await expect(page.getByRole("heading", { name: "Analytics" })).toBeVisible();
});
