import type { DataState, Project, PurchaseOrder, Supplier } from "@/lib/types";
import { cents, lineTotal, quoteTotals } from "./costing";
import { buildPlans, compareOffers, today } from "./sourcing";
import { sum } from "@/lib/utils";

export const orderTotal = (o: Pick<PurchaseOrder, "lines" | "delivery">) => cents(sum(o.lines, (l) => cents(l.qty * l.unitPrice)) + o.delivery);
export const orderReceived = (o: PurchaseOrder) => cents(sum(o.lines, (l) => cents(l.received * l.unitPrice)));
export const orderOpen = (o: PurchaseOrder) => !["Received", "Cancelled"].includes(o.status);
export const orderOverdue = (o: PurchaseOrder) => orderOpen(o) && o.expectedDate < today();
export const onTimePct = (s: Supplier) => { const d = sum(s.performance, (p) => p.deliveries); return d ? Math.round((sum(s.performance, (p) => p.onTime) / d) * 100) : null; };
export const procTotal = (p: DataState["procurement"][number]) => cents(sum(p.lines, (l) => cents(l.qty * (l.unitPrice ?? l.estUnitCost))) + sum(p.delivery, (d) => d.amount));

export function projectFinance(p: Project) {
  const budget = cents(sum(p.budget, (b) => b.amount));
  const actual = cents(sum(p.expenses, (e) => e.amount));
  const cat = (c: string) => ({ budget: p.budget.find((b) => b.category === c)?.amount ?? 0, actual: cents(sum(p.expenses.filter((e) => e.category === c), (e) => e.amount)) });
  const categories = [...new Set([...p.budget.map((b) => b.category), ...p.expenses.map((e) => e.category)])].map((c) => ({ category: c, ...cat(c) }));
  // Forecast: materials at the higher of budget and actual cost (they are bought early); other categories at actual cost plus the budget for work not yet done.
  const forecast = p.status === "Completed" ? actual : cents(sum(categories, (c) => (c.category === "Contingency" ? c.actual : c.category === "Materials" ? Math.max(c.budget, c.actual) : c.actual + c.budget * (1 - p.progress / 100))));
  const claimed = cents(sum(p.claims, (c) => c.amount));
  const profit = cents(p.value - forecast);
  const materials = cat("Materials");
  return { budget, actual, forecast, claimed, profit, marginPct: p.value ? Math.round((profit / p.value) * 1000) / 10 : 0, estimatedProfit: cents(p.value - budget), categories, materials, materialOver: materials.actual > materials.budget, forecastOver: forecast > budget };
}
export function projectAttention(p: Project, s: Pick<DataState, "orders" | "tasks">): string[] {
  if (p.status === "Completed") return [];
  const f = projectFinance(p), out: string[] = [], t = today();
  if (f.materialOver) out.push("Material cost over estimate");
  if (f.forecastOver) out.push("Forecast cost over budget");
  const late = p.milestones.filter((m) => !m.done && m.due < t).length; if (late) out.push(`${late} overdue milestone${late > 1 ? "s" : ""}`);
  const od = s.orders.filter((o) => o.projectId === p.id && orderOverdue(o)).length; if (od) out.push(`${od} overdue deliver${od > 1 ? "ies" : "y"}`);
  if (p.status === "On hold") out.push("On hold");
  return out;
}
export const daysTo = (d: string) => Math.round((new Date(d.slice(0, 10)).getTime() - new Date(today()).getTime()) / 864e5);

/** Saving = average suitable landed cost across offers less the best option, for each sourcing request. */
export function sourcingSavings(s: Pick<DataState, "sourcing" | "offers" | "suppliers" | "materials">) {
  return s.sourcing.map((r) => {
    const rows = compareOffers(s, r.lines, r.town, r.requiredDate);
    const best = buildPlans(s, r.lines, rows, r.town).find((p) => p.key === "best-value");
    const chosen = r.selections.length ? cents(sum(r.selections, (x) => x.qty * x.unitPrice + x.delivery)) : null;
    const average = cents(sum(r.lines, (l) => { const ok = rows.filter((x) => x.line.id === l.id && x.meetsSpec && !x.expired); return ok.length ? sum(ok, (x) => x.landed) / ok.length : 0; }));
    const cost = chosen ?? best?.total ?? average;
    return { request: r, average, best: best?.total ?? 0, cost, saving: Math.max(0, cents(average - cost)) };
  });
}

const OPEN_QUOTE = ["Sent"];
export function dashboardMetrics(s: DataState) {
  const t = today();
  const active = s.projects.filter((p) => p.status !== "Completed");
  const tot = (q: DataState["quotations"][number]) => quoteTotals(q).net;
  const sent = s.quotations.filter((q) => OPEN_QUOTE.includes(q.status));
  const decided = s.quotations.filter((q) => ["Accepted", "Rejected"].includes(q.status));
  const openOrders = s.orders.filter(orderOpen);
  return {
    newEnquiries: s.enquiries.filter((e) => e.status === "New" && !e.archived).length,
    openEnquiries: s.enquiries.filter((e) => !e.archived && !["Won", "Lost"].includes(e.status)).length,
    activeProjects: active.length,
    upcomingVisits: s.visits.filter((v) => ["Scheduled", "Approved"].includes(v.status) && v.start.slice(0, 10) >= t).length,
    visitsAwaitingPayment: s.visits.filter((v) => v.status === "Scheduled" && v.payment !== "Payment received").length,
    estimatesInProgress: s.quotations.filter((q) => q.status === "Draft").length,
    awaitingApproval: s.quotations.filter((q) => q.status === "Awaiting approval").length,
    outstandingQuotes: sent.length, outstandingValue: cents(sum(sent, tot)),
    confirmedValue: cents(sum(active, (p) => p.value)),
    activeSourcing: s.sourcing.filter((r) => r.status !== "Procurement created").length,
    supplierQuotesToReview: s.supplierQuotes.filter((q) => q.status === "Awaiting review").length,
    outstandingOrders: openOrders.length, outstandingOrderValue: cents(sum(openOrders, (o) => orderTotal(o) - orderReceived(o))),
    procurementCommitted: cents(sum(s.procurement.filter((p) => !["Completed", "Rejected", "Ordered"].includes(p.status)), procTotal) + sum(openOrders, orderTotal)),
    potentialSavings: cents(sum(sourcingSavings(s), (x) => x.saving)),
    attention: active.filter((p) => projectAttention(p, s).length).length,
    conversion: decided.length ? Math.round((decided.filter((q) => q.status === "Accepted").length / decided.length) * 100) : 0,
    pipelineValue: cents(sum(s.quotations.filter((q) => ["Draft", "Awaiting approval", "Approved", "Sent"].includes(q.status)), tot)),
  };
}

export function lastMonths(n: number, ref = new Date()) { return Array.from({ length: n }, (_, i) => { const d = new Date(ref.getFullYear(), ref.getMonth() - n + 1 + i, 1); return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: d.toLocaleDateString("en-ZA", { month: "short" }) + (d.getMonth() === 0 || i === 0 ? ` ${String(d.getFullYear()).slice(2)}` : "") }; }); }
export const monthOf = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };

export function monthlySeries(s: DataState, n = 7) {
  return lastMonths(n).map(({ key, label }) => {
    const decided = s.quotations.filter((q) => q.decidedAt && monthOf(q.decidedAt) === key);
    const won = decided.filter((q) => q.status === "Accepted").length;
    return { key, label, revenue: Math.round(sum(s.projects, (p) => sum(p.claims.filter((c) => monthOf(c.at) === key), (c) => c.amount))), spend: Math.round(sum(s.projects, (p) => sum(p.expenses.filter((e) => monthOf(e.at) === key), (e) => e.amount))), procurement: Math.round(sum(s.orders.filter((o) => o.status !== "Cancelled" && monthOf(o.issuedAt) === key), orderTotal)), won, decided: decided.length, rate: decided.length ? Math.round((won / decided.length) * 100) : 0 };
  });
}
/** Ordered value (excluding delivery) by material category. */
export function spendByCategory(s: Pick<DataState, "orders" | "materials">, from?: string, to?: string) {
  const m = new Map<string, number>();
  for (const o of s.orders) if (o.status !== "Cancelled" && (!from || o.issuedAt.slice(0, 10) >= from) && (!to || o.issuedAt.slice(0, 10) <= to)) for (const l of o.lines) { const c = s.materials.find((x) => x.id === l.materialId)?.category ?? "Other"; m.set(c, (m.get(c) ?? 0) + l.qty * l.unitPrice); }
  return [...m].map(([name, value]) => ({ name, value: Math.round(value) })).sort((a, b) => b.value - a.value);
}
export const pipelineStages = (s: DataState) => ["Draft", "Awaiting approval", "Approved", "Sent", "Accepted"].map((st) => ({ name: st, value: Math.round(sum(s.quotations.filter((q) => q.status === st), (q) => quoteTotals(q).net)), count: s.quotations.filter((q) => q.status === st).length }));
export const materialCostOf = (q: DataState["quotations"][number]) => cents(sum(q.lines.filter((l) => l.section === "Materials"), lineTotal));

export interface ActionItem { label: string; count: number; href: string; module: string }
export function actionCentre(s: DataState): ActionItem[] {
  const t = today();
  return [
    { label: "Supplier quotations to review", count: s.supplierQuotes.filter((q) => q.status === "Awaiting review").length, href: "/sourcing?tab=quotes", module: "sourcing" },
    { label: "Materials awaiting procurement", count: s.procurement.filter((p) => ["Requirement identified", "Comparing suppliers", "Supplier selected", "Approved"].includes(p.status)).length, href: "/procurement?tab=requests", module: "procurement" },
    { label: "Purchase requests awaiting approval", count: s.procurement.filter((p) => p.status === "Awaiting approval").length, href: "/procurement?status=Awaiting%20approval", module: "procurement" },
    { label: "Site visits requiring payment confirmation", count: s.visits.filter((v) => v.status === "Scheduled" && v.payment !== "Payment received").length, href: "/site-visits?payment=pending", module: "site-visits" },
    { label: "Quotations awaiting approval", count: s.quotations.filter((q) => q.status === "Awaiting approval").length, href: "/quotations?status=Awaiting%20approval", module: "quotations" },
    { label: "Projects ending within 30 days", count: s.projects.filter((p) => p.status !== "Completed" && daysTo(p.endDate) <= 30).length, href: "/projects?view=deadline", module: "projects" },
    { label: "Overdue deliveries", count: s.orders.filter(orderOverdue).length, href: "/procurement?tab=orders&view=overdue", module: "procurement" },
    { label: "Overdue tasks", count: s.tasks.filter((x) => x.status !== "Done" && x.due < t).length, href: "/tasks?view=overdue", module: "tasks" },
  ];
}
