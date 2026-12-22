import { expect, test } from "@playwright/test";
import { freshStart, state } from "./helpers";

test.beforeEach(async ({ page }) => { await freshStart(page); });

test("Business Assistant answers with valid links and a confirmed task", async ({ page }) => {
  const t = (id: string) => page.getByTestId(id); await page.goto("/assistants/business"); await t("suggested-question").first().click(); await expect(t("assistant-answer").first()).toContainText("Mock answer"); await expect(t("assistant-thread")).not.toContainText("Invalid link");
  const n = (await state(page)).tasks.length; await page.getByRole("button", { name: "Create task" }).click(); const f = t("form-submit"); if (await f.isVisible().catch(() => false)) await f.click(); await expect.poll(async () => (await state(page)).tasks.length).toBe(n + 1);
});
test("AI failures show a clear message", async ({ page }) => { await page.goto("/assistants/business"); await page.getByTestId("assistant-input").fill("FORCE_AI_ERROR"); await page.getByTestId("assistant-send").click(); await expect(page.getByTestId("assistant-error")).toBeVisible(); await expect(page.getByTestId("assistant-input")).toBeEnabled(); });
test("Document Assistant reads an upload and saves confirmed prices", async ({ page }) => {
  const t = (id: string) => page.getByTestId(id); await page.goto("/assistants/documents"); await t("doc-upload").setInputFiles({ name: "supplier-quote.csv", mimeType: "text/csv", buffer: Buffer.from("Item,Unit price\nCement 42.5N,111.11") }); await expect(t("doc-list")).toContainText("supplier-quote.csv");
  await t("doc-mode").selectOption({ index: 1 }); await t("analyse").click(); await expect(t("doc-summary")).toContainText("Mock document summary"); await expect(t("doc-items")).toBeVisible(); await t("doc-supplier").selectOption({ index: 1 });
  const has = async () => (await state(page)).offers.some((o: { price: number }) => o.price === 111.11); expect(await has()).toBe(false); await t("save-prices").click(); await expect.poll(has).toBe(true);
});
test("receptionist call: play, pause, end and create a task", async ({ page }) => {
  const t = (id: string) => page.getByTestId(id); await page.goto("/assistants/receptionist"); await expect(page.locator("main")).toContainText(/simulation/i); await t("call-scenario").selectOption("delivery"); await t("call-start").click(); await expect(t("call-status")).toContainText(/Ringing|Live|progress|Connected/i); await expect(t("call-transcript").locator("> div").first()).toBeVisible();
  await t("call-pause").click(); await t("call-start").click(); await t("call-end").click(); await expect(t("call-summary-text")).toBeVisible(); const n = (await state(page)).tasks.length; await t("call-task").click(); await expect(t("call-result")).toBeVisible(); expect((await state(page)).tasks.length).toBe(n + 1); await expect(t("calls-table").getByTestId("row").first()).toBeVisible(); await t("call-reset").click(); await expect(t("call-summary-text")).toHaveCount(0);
});
test("without AI, features say so and manual work continues", async ({ page }) => {
  await page.route("**/api/ai/**", (r) => (r.request().url().endsWith("/status") ? r.fulfill({ json: { configured: false, model: null } }) : r.fulfill({ status: 503, json: { error: { code: "not_configured", message: "Live AI is not set up on this server." } } })));
  await page.goto("/sourcing/new"); await expect(page.getByTestId("ai-badge").first()).toHaveAttribute("data-state", "off"); await page.getByTestId("request-text").fill("Find 500 bags of 42.5N cement for a project in Midrand"); await page.getByTestId("match-text").click(); await expect(page.getByTestId("request-lines").locator("li")).toHaveCount(1); await page.getByTestId("compare").click(); await page.waitForURL(/\/sourcing\/(?!new)/); await expect(page.getByTestId("plan-best-value")).toBeVisible();
});
