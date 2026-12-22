import { describe, expect, it } from "vitest";
import { buildSeed, PRIMARY_REQUEST } from "@/lib/data/seed";
import { buildPlans, compareOffers, pricePlan } from "@/lib/engines/sourcing";
import { matchRequest } from "@/lib/engines/text-match";
import { cents, lineTotal, quoteTotals, sellLines } from "@/lib/engines/costing";
import { actionCentre, dashboardMetrics, orderOverdue, orderTotal, projectFinance } from "@/lib/engines/metrics";
import type { CostLine, Pricing } from "@/lib/types";

const s = buildSeed(new Date());
const line = (p: Partial<CostLine>): CostLine => ({ id: "x", section: "Materials", description: "", qty: 1, unit: "each", unitCost: 0, discountPct: 0, source: "Manual", ...p });
const pricing: Pricing = { overheadPct: 8, contingencyPct: 5, mode: "markup", markupPct: 18, marginPct: 15, discountPct: 0, vat: "standard", vatRate: 15 };
const basket = ([["mat-cem-425n", 500], ["mat-cru-19", 30], ["mat-blk-140", 2000]] as const).map(([id, qty], i) => { const m = s.materials.find((x) => x.id === id)!; return { id: `l${i}`, materialId: id, description: m.name, spec: m.spec, qty, unit: m.unit }; });

describe("quotation costing", () => {
  it("applies overheads, contingency, markup, discount and VAT in order", () => {
    const t = quoteTotals({ lines: [line({ qty: 10, unitCost: 100 }), line({ section: "Labour", qty: 2, unitCost: 250, discountPct: 10 })], pricing: { ...pricing, discountPct: 5 } });
    expect(t.direct).toBe(1450); expect(t.overhead).toBe(116); expect(t.contingency).toBe(72.5); expect(t.cost).toBe(1638.5);
    expect(t.beforeDiscount).toBe(1933.43); expect(t.discount).toBe(96.67); expect(t.net).toBe(1836.76); expect(t.vat).toBe(275.51); expect(t.total).toBe(2112.27); expect(t.profit).toBe(198.26);
  });
  it("reaches the target margin and honours the VAT treatment", () => {
    const t = quoteTotals({ lines: [line({ qty: 1, unitCost: 8500 })], pricing: { ...pricing, overheadPct: 0, contingencyPct: 0, mode: "margin", marginPct: 15, vat: "zero-rated" } });
    expect(t.net).toBe(10000); expect(t.marginPct).toBe(15); expect(t.vat).toBe(0);
  });
  it("shows customers line amounts that add up to the net total for every seeded quotation", () => {
    for (const q of s.quotations) expect(cents(sellLines(q).reduce((a, r) => a + r.amount, 0))).toBe(quoteTotals(q).net);
  });
  it("rounds half cents up", () => { expect(cents(1.005)).toBe(1.01); expect(lineTotal({ qty: 3, unitCost: 0.335, discountPct: 0 })).toBe(1.01); });
});

describe("material sourcing", () => {
  const rows = compareOffers(s, basket, "Midrand"), plans = buildPlans(s, basket, rows, "Midrand"), best = plans.find((p) => p.key === "best-value")!, cem = rows.filter((r) => r.line.materialId === "mat-cem-425n"), by = (n: string) => cem.find((r) => r.supplier.name.startsWith(n))!;
  it("shows that the cheapest suitable unit price is not the cheapest landed cost, and flags its stock", () => {
    expect(by("Highveld").offer.price).toBeLessThan(by("Ubuntu").offer.price); expect(by("Highveld").landedUnit).toBeGreaterThan(by("Ubuntu").landedUnit); expect(by("Highveld").enoughStock).toBe(false);
  });
  it("marks a supplier that fails the specification", () => { const v = by("ValueBuild"); expect(v.meetsSpec).toBe(false); expect(v.eligible).toBe(false); });
  it("offers a faster, dearer option", () => { const f = plans.find((p) => p.key === "fastest")!; expect(f.total).toBeGreaterThan(best.total); expect(f.leadDays).toBeLessThan(best.leadDays); });
  it("combines suppliers and covers every quantity with suitable stock", () => {
    expect(new Set(best.selections.map((x) => x.supplierId)).size).toBeGreaterThan(1);
    for (const l of basket) expect(best.selections.filter((x) => x.lineId === l.id).reduce((a, x) => a + x.qty, 0)).toBe(l.qty);
    for (const x of best.selections) { const o = s.offers.find((y) => y.id === x.offerId)!; expect(x.qty).toBeLessThanOrEqual(o.stock); expect(o.grade).toBe(s.materials.find((m) => m.id === o.materialId)!.grade); }
  });
  it("totals materials and delivery exactly", () => { expect(cents(best.selections.reduce((a, x) => a + x.qty * x.unitPrice + x.delivery, 0))).toBeCloseTo(best.total, 1); });
  it("splits a line when one supplier is short of stock", () => {
    const big = [{ ...basket[0], qty: 1600 }], r = compareOffers(s, big, "Midrand"), p = buildPlans(s, big, r, "Midrand").find((x) => x.key === "best-value")!;
    expect(p.selections.length).toBeGreaterThan(1); expect(p.selections.reduce((a, x) => a + x.qty, 0)).toBe(1600);
  });
  it("prices an empty plan at zero", () => { expect(pricePlan(s, [], "Midrand").total).toBe(0); });
  it("reads the example request without AI", () => {
    const m = matchRequest(PRIMARY_REQUEST, s.materials); expect(m.lines.map((l) => [l.materialId, l.qty])).toEqual([["mat-cem-425n", 500], ["mat-cru-19", 30], ["mat-blk-140", 2000]]); expect(m.town).toBe("Midrand");
  });
});

describe("demonstration data", () => {
  it("meets the required record counts", () => {
    const min = { customers: 25, enquiries: 35, suppliers: 15, materials: 80, visits: 12, quotations: 20, procurement: 15 } as const;
    for (const [k, n] of Object.entries(min)) expect(s[k as keyof typeof min].length, k).toBeGreaterThanOrEqual(n);
    expect(s.projects.filter((p) => p.status !== "Completed").length).toBeGreaterThanOrEqual(10); expect(s.documents.length).toBeGreaterThan(5); expect(s.communications.length).toBeGreaterThan(20); expect(s.tasks.length).toBeGreaterThan(20);
  });
  it("has unique ids and references that exist", () => {
    const all = [s.customers, s.enquiries, s.suppliers, s.materials, s.offers, s.sourcing, s.visits, s.quotations, s.procurement, s.orders, s.projects, s.tasks, s.documents, s.communications].flat() as { id: string }[], ids = new Set(all.map((x) => x.id)); expect(ids.size).toBe(all.length);
    const has = (id?: string) => { if (id) expect(ids.has(id), id).toBe(true); };
    s.enquiries.forEach((e) => has(e.customerId)); s.quotations.forEach((q) => { has(q.customerId); has(q.enquiryId); has(q.projectId); q.lines.forEach((l) => has(l.materialId)); }); s.orders.forEach((o) => { has(o.supplierId); has(o.projectId); has(o.requestId); }); s.offers.forEach((o) => { has(o.supplierId); has(o.materialId); }); s.projects.forEach((p) => { has(p.customerId); has(p.quotationId); });
    s.tasks.forEach((t) => t.refs.forEach((r) => has(r.id))); s.documents.forEach((d) => d.refs.forEach((r) => has(r.id)));
  });
  it("uses only reserved example addresses", () => { for (const x of [...s.customers, ...s.suppliers, ...s.employees]) expect(x.email).toMatch(/\.example$/); });
  it("gives dashboard figures that match the records", () => {
    const m = dashboardMetrics(s), a = actionCentre(s); expect(m.newEnquiries).toBe(s.enquiries.filter((e) => e.status === "New").length); expect(m.outstandingOrderValue).toBeGreaterThan(0);
    expect(a.find((x) => /overdue deliver/i.test(x.label))?.count).toBe(s.orders.filter(orderOverdue).length); s.orders.forEach((o) => expect(orderTotal(o)).toBeGreaterThan(0)); s.projects.forEach((p) => expect(Number.isFinite(projectFinance(p).marginPct)).toBe(true));
  });
});
