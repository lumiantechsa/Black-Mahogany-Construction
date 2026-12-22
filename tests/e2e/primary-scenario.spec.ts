import { expect, test } from "@playwright/test";
import { freshStart, state, watchErrors } from "./helpers";

test("enquiry to delivery on one linked set of records", async ({ page }) => {
  test.setTimeout(180_000);
  const w = watchErrors(page), t = (id: string) => page.getByTestId(id);
  await freshStart(page);

  // Enquiry and AI analysis
  await page.goto("/enquiries"); await t("simulate-incoming").click(); await t("receive-primary").click();
  await page.waitForURL(/\/enquiries\/.+/);
  let s = await state(page); const enq = s.enquiries.find((e: { title: string }) => /Kgosi/.test(e.title)); expect(enq).toBeTruthy();
  await page.goto(`/enquiries/${enq.id}`); await t("run-analysis").click(); await expect(t("analysis-summary")).toContainText("Mock analysis"); await t("approve-analysis").click();

  // Charged site visit
  await t("schedule-visit").click(); await t("form-submit").click();
  await expect.poll(async () => (await state(page)).visits.some((v: { enquiryId: string }) => v.enquiryId === enq.id)).toBe(true);
  const visit = (await state(page)).visits.find((v: { enquiryId: string }) => v.enquiryId === enq.id); await page.goto(`/site-visits/${visit.id}`);
  for (let i = 0; i < 3; i++) await t("advance-payment").click();
  await t("approve-visit").click(); await page.getByRole("tab", { name: "Assessment" }).click(); await t("fill-sample").click(); await t("complete-assessment").click();
  await page.goto(`/site-visits/${visit.id}?tab=scope`); await t("draft-scope").click(); await expect(t("scope-summary")).toContainText("Mock scope"); await expect(t("scope-materials")).toContainText("Cement"); await t("submit-qs").click();
  await expect.poll(async () => (await state(page)).quotations.some((q: { enquiryId: string }) => q.enquiryId === enq.id)).toBe(true);
  const quote = (await state(page)).quotations.find((q: { enquiryId: string }) => q.enquiryId === enq.id);

  // Sourcing
  await page.goto(`/sourcing/new?enquiry=${enq.id}`); await expect(t("request-text")).not.toHaveValue(""); await t("interpret").click(); await expect(t("request-lines").locator("li")).toHaveCount(3); await t("compare").click();
  await page.waitForURL(/\/sourcing\/(?!new)/); await expect(t("plan-best-value")).toBeVisible(); await t("recommend").click(); await expect(t("recommendation-text")).toContainText("Mock recommendation");
  await t("plan-best-value").getByRole("button").click(); await expect(t("selected-total")).toBeVisible();
  await expect(page.getByTestId("comparison-table")).toContainText("does not meet");
  await t("add-to-estimate").click(); await t("f-q").selectOption(quote.id); await t("form-submit").click(); await page.waitForURL(`**/quotations/${quote.id}`);

  // Estimate, approval and PDF
  const before = await t("cost-line").count(); await t("draft-estimate").click(); await expect(t("draft-summary")).toContainText("Mock estimate"); await t("accept-draft").click(); await expect.poll(() => t("cost-line").count()).toBeGreaterThan(before);
  await t("submit-quote").click(); await expect(t("approve-quote")).toHaveCount(0); // blocked: the G5 line has no quantity yet
  const g5 = t("cost-line").filter({ hasText: "G5" }).locator("input").first(); await g5.fill("40"); await g5.blur();
  await t("submit-quote").click(); await t("approve-quote").click();
  const [pdf] = await Promise.all([page.waitForEvent("download"), t("quote-pdf").click()]); expect(pdf.suggestedFilename()).toMatch(/\.pdf$/);
  await t("send-quote").click(); await t("accept-quote").click(); await t("convert-quote").click(); await t("form-submit").click(); await page.waitForURL("**/projects/**");

  // Procurement and delivery
  await page.goto(page.url().split("?")[0] + "?tab=procurement"); await t("project-procure").click(); await page.waitForURL(/\/procurement\//);
  if (await t("compare-suppliers").isVisible()) await t("compare-suppliers").click();
  await t("submit-procurement").click(); await t("approve-procurement").click(); await t("create-orders").click();
  s = await state(page); const pr = s.procurement.find((p: { id: string }) => page.url().includes(p.id)); const orders = s.orders.filter((o: { requestId: string }) => o.requestId === pr.id); expect(orders.length).toBeGreaterThan(1);
  for (const o of orders) {
    await page.goto(`/procurement/orders/${o.id}`); await t("confirm-order").click(); await t("schedule-delivery").click(); await t("form-submit").click();
    await t("receive-goods").click(); await t("form-submit").click(); await expect(t("grn")).toHaveCount(1);
  }
  s = await state(page); expect(s.procurement.find((p: { id: string }) => p.id === pr.id).status).toBe("Completed"); expect(s.enquiries.find((e: { id: string }) => e.id === enq.id).status).toBe("Won");
  await page.reload(); expect((await state(page)).procurement.find((p: { id: string }) => p.id === pr.id).status).toBe("Completed");
  w.expectClean();
});
