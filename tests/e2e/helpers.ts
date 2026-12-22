import { expect, type Page } from "@playwright/test";

export type Role = "director" | "admin" | "procurement" | "qs" | "engineer" | "pm";
/** Start from the original demonstration data and sign in through the demo entry. */
export async function freshStart(page: Page, role: Role = "director") {
  await page.goto("/login");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await page.getByTestId("login-role").selectOption(role);
  await page.getByTestId("enter-demo").click();
  await page.waitForURL("**/dashboard");
}
/** The saved application state in this browser. */
export async function state(page: Page) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return page.evaluate(() => JSON.parse(localStorage.getItem("bm-portal")!).state as any);
}
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  return { errors, expectClean: () => expect(errors, errors.join("\n")).toEqual([]) };
}
