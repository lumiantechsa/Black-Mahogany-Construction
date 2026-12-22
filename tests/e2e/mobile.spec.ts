import { expect, test } from "@playwright/test";
import { freshStart, state } from "./helpers";

test("pages fit a phone screen", async ({ page }) => {
  test.setTimeout(150_000); await freshStart(page); const s = await state(page);
  for (const r of ["dashboard", "enquiries", `enquiries/${s.enquiries[0].id}`, "sourcing", `sourcing/${s.sourcing[0].id}`, "suppliers", "catalogue", "procurement", `procurement/${s.procurement[0].id}`, "site-visits", "quotations", `quotations/${s.quotations[0].id}`, "projects", `projects/${s.projects[0].id}`, "tasks", "communications", "documents", "assistants/business", "assistants/receptionist", "reports", "settings"]) {
    await page.goto(`/${r}`); await expect(page.locator("main h1").first()).toBeVisible(); expect(await page.evaluate(() => { const m = document.querySelector("main")!; return Math.max(document.documentElement.scrollWidth - innerWidth, m.scrollWidth - m.clientWidth); }), r).toBeLessThanOrEqual(1);
  }
});
test("phone navigation opens and changes page", async ({ page }) => { await freshStart(page); await page.getByRole("button", { name: "Open navigation" }).click(); await page.getByRole("dialog").getByRole("link", { name: "Material Sourcing" }).click(); await expect(page).toHaveURL(/sourcing/); await expect(page.getByTestId("sourcing-query")).toBeVisible(); });
