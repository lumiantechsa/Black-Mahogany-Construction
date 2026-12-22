import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { freshStart, state, watchErrors } from "./helpers";

test.beforeEach(async ({ page }) => { await freshStart(page); });

test("customer form validates, saves and survives a reload", async ({ page }) => {
  const t = (id: string) => page.getByTestId(id); await page.goto("/customers"); await t("new-customer").click(); await t("form-submit").click(); await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible();
  await t("f-name").fill("Palesa Test"); await t("f-email").fill("not-an-email"); await t("f-phone").fill("+27 82 555 0199"); await t("form-submit").click(); await expect(t("f-email")).toHaveAttribute("aria-invalid", "true"); await t("f-email").fill("palesa@test.example"); await t("form-submit").click();
  await expect.poll(async () => (await state(page)).customers.some((c: { name: string }) => c.name === "Palesa Test")).toBe(true); await page.goto("/customers"); await page.getByPlaceholder("Search customers").fill("Palesa Test"); await expect(t("row")).toHaveCount(1);
});
test("tables search and filter", async ({ page }) => {
  await page.goto("/catalogue"); await page.getByPlaceholder("Search materials").fill("42.5N"); await expect(page.getByTestId("row").first()).toContainText("42.5N"); await page.getByPlaceholder("Search materials").fill("zzzz"); await expect(page.locator("main")).toContainText("No matching records");
  await page.goto("/procurement?status=Awaiting%20approval"); for (const r of await page.getByTestId("row").all()) await expect(r).toContainText("Awaiting approval");
});
test("RFQ, supplier response and comparison report", async ({ page }) => {
  const t = (id: string) => page.getByTestId(id); const r = (await state(page)).sourcing.find((x: { status: string }) => x.status === "Offers compared"); await page.goto(`/sourcing/${r.id}`);
  await page.getByRole("checkbox", { name: /^Compare / }).nth(0).click(); await page.getByRole("checkbox", { name: /^Compare / }).nth(1).click(); await t("side-by-side").click(); await expect(t("side-table")).toContainText("Total landed cost"); await page.keyboard.press("Escape");
  await t("new-rfq").click(); const boxes = page.getByRole("dialog").getByRole("checkbox"); if (await boxes.count() && !(await boxes.first().isChecked())) await boxes.first().click(); await t("draft-rfq").click(); await expect(page.getByRole("dialog").locator("textarea")).toHaveValue(/Mock RFQ/); await t("form-submit").click();
  await t("simulate-response").first().click(); await expect(page.locator("main")).toContainText(/Awaiting review|cannot quote|Declined/i);
  const [d] = await Promise.all([page.waitForEvent("download"), t("comparison-pdf").click()]); expect(d.suggestedFilename()).toMatch(/pdf$/);
});
test("catalogue CSV export and import", async ({ page }) => {
  const t = (id: string) => page.getByTestId(id); await page.goto("/catalogue"); const [d] = await Promise.all([page.waitForEvent("download"), t("export-csv").click()]); const csv = readFileSync(await d.path(), "utf8"); expect(csv.split("\n").length).toBeGreaterThan(80);
  const rows = csv.split("\n"), cols = rows[0].replace(/^\uFEFF/, "").trim(); expect(cols.toLowerCase()).toContain("sku");
  await t("import-csv").setInputFiles({ name: "items.csv", mimeType: "text/csv", buffer: Buffer.from(rows.slice(0, 3).join("\n")) }); await expect(t("confirm-import")).toBeVisible();
});
test("communications: send, simulate reply", async ({ page }) => {
  const t = (id: string) => page.getByTestId(id); const c = (await state(page)).communications.find((x: { party: { type: string } }) => x.party.type === "customer"); await page.goto(`/communications?party=${c.party.id}`); await t("reply-text").fill("Test message to customer"); await t("send-reply").click(); await expect(t("thread")).toContainText("Test message to customer");
  const n = (await state(page)).communications.length; await t("simulate-reply").click(); await page.getByRole("menuitem").first().click(); await expect.poll(async () => (await state(page)).communications.length).toBeGreaterThan(n);
});
test("tasks: create, list, board, calendar", async ({ page }) => {
  const t = (id: string) => page.getByTestId(id); await page.goto("/tasks"); await t("new-task").click(); await t("f-title").fill("Check pump booking"); await t("form-submit").click(); await page.getByPlaceholder("Search tasks").fill("pump booking"); await expect(t("row")).toHaveCount(1);
  await page.goto("/tasks?mode=board"); await expect(t("task-board")).toContainText("Check pump booking"); await page.goto("/tasks?mode=calendar"); await expect(t("calendar")).toBeVisible();
});
test("reports filter and export", async ({ page }) => {
  await page.goto("/reports?tab=procurement"); await expect(page.locator("main svg.recharts-surface").first()).toBeVisible(); await page.getByTestId("report-category").selectOption({ index: 1 });
  const [a] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-csv").click().then(() => page.getByRole("menuitem").first().click())]); expect(a.suggestedFilename()).toMatch(/csv$/); const [b] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-pdf").click()]); expect(b.suggestedFilename()).toMatch(/pdf$/);
});
test("settings save, notifications, search and data reset", async ({ page }) => {
  const t = (id: string) => page.getByTestId(id); await page.goto("/settings?tab=visits"); await t("visit-fee").fill("3000"); await t("save-settings").click(); expect((await state(page)).settings.visits.fee).toBe(3000);
  await t("global-search").click(); await t("search-input").fill("cement"); await expect(page.getByRole("dialog")).toContainText("Cement"); await page.keyboard.press("Escape"); await t("notifications-bell").click(); await expect(page.getByRole("menu").or(page.getByRole("dialog"))).toBeVisible(); await page.keyboard.press("Escape");
  await page.goto("/settings?tab=demo"); await t("reset-data").click(); await t("confirm").click(); await expect.poll(async () => (await state(page)).settings.visits.fee).toBe(2850);
});
test("every main page opens without errors", async ({ page }) => {
  const w = watchErrors(page); for (const r of ["dashboard", "enquiries", "customers", "sourcing", "suppliers", "catalogue", "procurement", "site-visits", "quotations", "projects", "tasks", "communications", "documents", "assistants", "reports", "settings", "notifications"]) { await page.goto(`/${r}`); await expect(page.locator("main h1").first()).toBeVisible(); await expect(page.locator("body")).not.toContainText(/yankees|undefined|NaN/i); } w.expectClean();
});
