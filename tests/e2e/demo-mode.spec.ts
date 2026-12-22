import { expect, test } from "@playwright/test";
import { freshStart, state, watchErrors } from "./helpers";

test("all 27 guided steps open without other clicks", async ({ page }) => {
  test.setTimeout(180_000);
  const w = watchErrors(page), t = (id: string) => page.getByTestId(id); await freshStart(page); await t("demo-mode-button").click(); await expect(t("demo-panel")).toBeVisible();
  let last = "";
  for (let i = 1; i <= 27; i++) {
    await expect(t("demo-panel")).toContainText(new RegExp(`${i} (of|/) 27`)); const title = await t("demo-step-title").innerText(); expect(title).not.toBe(last); last = title;
    await expect(page.locator("main")).not.toContainText(/Record not found|not have access/i); await expect(page.locator("main h1").first()).toBeVisible();
    if (i < 27) await t("demo-next").click();
  }
  await expect(t("demo-next")).toHaveCount(0); w.expectClean();
});
test("previous, step list, hide, show, reset, core only and exit", async ({ page }) => {
  const t = (id: string) => page.getByTestId(id); await freshStart(page); await t("demo-mode-button").click(); const first = await t("demo-step-title").innerText();
  await t("demo-next").click(); await t("demo-prev").click(); await expect(t("demo-step-title")).toHaveText(first);
  await t("demo-core").click(); for (let i = 0; i < 3; i++) await t("demo-next").click(); await expect(t("demo-step-title")).toContainText("Schedule a charged site visit"); // the optional step is skipped
  await t("demo-all").click(); await page.getByRole("menuitem", { name: /Create a procurement request/ }).click(); await expect(page).toHaveURL(/projects\/.*procurement/);
  await t("demo-hide").click(); await expect(t("demo-panel")).toHaveCount(0); await t("demo-show").click(); await expect(t("demo-panel")).toBeVisible();
  await t("demo-reset").click(); await expect(page).toHaveURL(/dashboard/); expect((await state(page)).enquiries.some((e: { title: string }) => /Kgosi/.test(e.title))).toBe(false);
  await t("demo-exit").click(); await expect(t("demo-panel")).toHaveCount(0);
});
