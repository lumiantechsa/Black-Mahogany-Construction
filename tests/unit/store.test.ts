import { beforeEach, describe, expect, it } from "vitest";
import { useApp } from "@/lib/store";
import { PRIMARY } from "@/lib/data/seed";
import { prepareTo, scenario } from "@/lib/demo/scenario";
import { DEMO_STEPS } from "@/lib/demo/steps";
import { callScenarios } from "@/lib/data/calls";
import { repliesFor } from "@/lib/data/replies";
import { quoteTotals } from "@/lib/engines/costing";
import { orderTotal, projectFinance } from "@/lib/engines/metrics";

const S = () => useApp.getState();
beforeEach(() => { S().login("director"); S().resetAll(); });

describe("primary scenario", () => {
  it("runs from enquiry to delivery on linked records", () => {
    prepareTo(16); const x = scenario();
    expect(x.enquiry?.status).toBe("Won"); expect(x.visit?.submittedToQs).toBe(true); expect(x.quote?.status).toBe("Accepted"); expect(x.project?.quotationId).toBe(x.quote?.id); expect(x.procurement?.status).toBe("Completed");
    expect(x.orders.length).toBeGreaterThan(1); expect(x.orders.every((o) => o.status === "Received")).toBe(true);
    const received = x.orders.reduce((a, o) => a + orderTotal(o), 0); expect(projectFinance(x.project!).materials.actual).toBeCloseTo(received, 0); expect(x.project!.value).toBe(quoteTotals(x.quote!).net);
  });
  it("opens every guided step from a clean start, in any order", () => {
    expect(DEMO_STEPS).toHaveLength(27);
    for (const i of [26, 12, 21, 5, 18]) { S().resetAll(); prepareTo(DEMO_STEPS[i].needs); expect(DEMO_STEPS[i].route()).toMatch(/^\/[a-z]/); expect(DEMO_STEPS[i].route()).not.toContain("undefined"); }
  });
  it("continues after the presenter rejects the quotation or the purchase request", () => {
    prepareTo(11); S().decideQuote(scenario().quote!.id, false, "Too high"); prepareTo(14); expect(scenario().procurement?.status).toBe("Approved");
    S().resetAll(); prepareTo(13); const id = S().procurementFromProject(scenario().project!.id); S().compareProcurement(id); S().submitProcurement(id); S().decideProcurement(id, false, "No"); prepareTo(16); expect(scenario().procurement?.status).toBe("Completed");
  });
  it("is repeatable without duplicating records", () => { prepareTo(16); const n = [S().quotations.length, S().projects.length, S().orders.length]; prepareTo(16); expect([S().quotations.length, S().projects.length, S().orders.length]).toEqual(n); });
  it("restores the original data on reset", () => { const n = S().enquiries.length; prepareTo(16); S().resetAll(); expect(S().enquiries.length).toBe(n); expect(S().enquiries.some((e) => e.id === PRIMARY.enquiry)).toBe(false); });
});

describe("controls", () => {
  it("does not change an approved quotation", () => { const q = S().quotations.find((x) => x.status === "Sent")!; S().editQuote(q.id, { scope: "Changed" }); expect(S().quotations.find((x) => x.id === q.id)!.scope).toBe(q.scope); });
  it("limits approval to roles with permission", () => {
    const q = S().quotations.find((x) => x.status === "Awaiting approval")!, p = S().procurement.find((x) => x.status === "Awaiting approval")!; S().switchRole("procurement");
    expect(S().approveQuote(q.id)).toBe(false); expect(S().decideProcurement(p.id, true)).toBe(false); expect(S().quotations.find((x) => x.id === q.id)!.status).toBe("Awaiting approval"); S().setSettings((x) => { x.visits.fee = 1; }); expect(S().settings.visits.fee).not.toBe(1);
  });
  it("requires payment before a site visit is approved", () => { const v = S().visits.find((x) => x.status === "Scheduled" && x.payment === "Not requested")!; S().approveVisit(v.id, "emp-eng"); expect(S().visits.find((x) => x.id === v.id)!.status).toBe("Scheduled"); });
  it("keeps the earlier version when a quotation is revised", () => { const q = S().quotations.find((x) => x.status === "Sent")!; S().reviseQuote(q.id, "New price"); const n = S().quotations.find((x) => x.id === q.id)!; expect(n.revision).toBe(q.revision + 1); expect(n.revisions[0].total).toBe(quoteTotals(q).total); expect(n.status).toBe("Draft"); });
  it("records partial deliveries and never receives more than was ordered", () => {
    prepareTo(15); const o = scenario().orders[0]; S().confirmOrder(o.id); const l = o.lines[0]; S().receiveGoods(o.id, [{ lineId: l.id, qty: l.qty / 2 }], ""); expect(S().orders.find((x) => x.id === o.id)!.status).toBe("Partially received");
    S().receiveGoods(o.id, o.lines.map((x) => ({ lineId: x.id, qty: x.qty * 5 })), ""); const n = S().orders.find((x) => x.id === o.id)!; expect(n.lines.every((x) => x.received <= x.qty)).toBe(true); expect(n.status).toBe("Received");
  });
});

describe("simulations update records", () => {
  it("supplier call creates a procurement task", () => {
    const c = callScenarios(S()); expect(c).toHaveLength(5); const d = c.find((x) => x.key === "delivery")!; expect(d.task.assigneeId).toBe("emp-proc"); expect(d.refs.some((r) => r.type === "po")).toBe(true); const id = S().createTask({ ...d.task, refs: d.refs }); expect(S().tasks.find((t) => t.id === id)?.assigneeId).toBe("emp-proc");
  });
  it("every predefined reply runs without errors", () => {
    const parties = [...S().customers.map((c) => ({ type: "customer" as const, id: c.id })), ...S().suppliers.map((c) => ({ type: "supplier" as const, id: c.id }))]; let n = 0;
    for (const p of parties) for (const label of repliesFor(p, S()).map((x) => x.label)) { const r = repliesFor(p, S()).find((x) => x.label === label); if (!r) continue;  const before = S().communications.length + S().activities.length; r.run(); expect(S().communications.length + S().activities.length, r.label).toBeGreaterThan(before); n++; } expect(n).toBeGreaterThan(40);
  });
});
