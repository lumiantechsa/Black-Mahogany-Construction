import { expect, test } from "@playwright/test";
import { freshStart, state, type Role } from "./helpers";

const cases: [Role, string[], string[], string][] = [
  ["director", ["Material Sourcing", "Settings", "Reports"], [], "/settings"], ["admin", ["Enquiries", "Site Visits"], ["Material Sourcing", "Procurement"], "/procurement"], ["procurement", ["Material Sourcing", "Suppliers"], ["Enquiries"], "/enquiries"],
  ["qs", ["Estimates & Quotations", "Material Sourcing"], ["Settings"], "/settings"], ["engineer", ["Site Visits", "Projects"], ["Material Sourcing", "Procurement"], "/procurement"], ["pm", ["Projects", "Tasks", "Procurement"], ["Enquiries"], "/enquiries"],
];
for (const [role, yes, no, blocked] of cases) test(`${role} sees the right modules`, async ({ page }) => {
  await freshStart(page, role); const nav = page.getByTestId("sidebar"); for (const m of yes) await expect(nav.getByRole("link", { name: m })).toBeVisible(); for (const m of no) await expect(nav.getByRole("link", { name: m, exact: true })).toHaveCount(0);
  for (const m of ["Automation Hub", "Workflow Builder", "Developer Console", "API Configuration"]) await expect(nav).not.toContainText(m);
  await page.goto(blocked); if (role === "director") await expect(page.getByTestId("save-settings")).toBeVisible(); else { await expect(page.locator("main")).toContainText(/access/i); await expect(page.getByTestId("row")).toHaveCount(0); }
});
test("a role without approval rights cannot approve a quotation", async ({ page }) => {
  await freshStart(page, "qs"); const q = (await state(page)).quotations.find((x: { status: string }) => x.status === "Awaiting approval"); await page.goto(`/quotations/${q.id}`); await expect(page.locator("main")).toContainText("Waiting for the Managing Director"); await expect(page.getByTestId("approve-quote")).toHaveCount(0);
});
test("pages need a sign-in", async ({ page }) => { await page.goto("/quotations"); await page.waitForURL("**/login*"); await expect(page.getByTestId("enter-demo")).toBeVisible(); });
test("sign-in form validates", async ({ page }) => { await page.goto("/login"); await page.waitForLoadState("networkidle"); await page.getByTestId("login-email").fill("wrong"); await page.getByTestId("login-submit").click(); await expect(page).toHaveURL(/login/); await expect(page.getByRole("alert").first()).toBeVisible(); });
