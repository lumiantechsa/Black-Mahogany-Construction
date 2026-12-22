"use client";
import type { AIRecommendation, AppRole, AssistantKey, ChatMsg, CostLine, DocRecord, EnquiryAnalysis, ID, Material, ReqLine, ScopeDraft } from "@/lib/types";
import { useApp } from "@/lib/store";
import { RATES } from "@/lib/data/reference";
import { ROLE_LABEL } from "@/lib/data/settings";
import { cents, quoteTotals } from "@/lib/engines/costing";
import { compareOffers, today, type OfferRow, type Plan } from "@/lib/engines/sourcing";
import { dashboardMetrics, onTimePct, orderOpen, orderOverdue, orderReceived, orderTotal, procTotal, projectAttention, projectFinance, sourcingSavings } from "@/lib/engines/metrics";
import { callAI } from "./client";
import type { AssistantResult, CatalogueResult, DocMode, DocumentResult, EnquiryResult, EstimateResult, MessageResult, ParseResult, ProjectSummaryResult, RecommendResult, ScopeResult } from "./types";

const S = () => useApp.getState();
const slim = (ms: Material[]) => ms.filter((m) => !m.archived).map((m) => ({ id: m.id, name: m.name, category: m.category, unit: m.unit, spec: m.spec }));
const now = () => new Date().toISOString();

export async function analyseEnquiry(id: ID) {
  const s = S(), e = s.enquiries.find((x) => x.id === id)!, c = s.customers.find((x) => x.id === e.customerId);
  const { data, model } = await callAI<EnquiryResult>("enquiry", { enquiry: { customer: c?.name, company: c?.company, type: c?.type, projectType: e.projectType, title: e.title, description: e.description, location: e.address || e.town, budget: e.budget ?? null, timeframe: e.timeframe ?? null, documents: s.documents.filter((d) => d.refs.some((r) => r.id === id)).map((d) => d.name), siteVisitFeeExclVat: s.settings.visits.fee, notes: e.notes.map((n) => n.text) } });
  const a: EnquiryAnalysis = { ...data, at: now(), model, review: "Pending" };
  s.setAnalysis(id, a);
}

export async function draftScope(visitId: ID) {
  const s = S(), v = s.visits.find((x) => x.id === visitId)!, e = s.enquiries.find((x) => x.id === v.enquiryId);
  const { data, model } = await callAI<ScopeResult>("scope", { assessment: { enquiry: e?.description, projectType: e?.projectType, site: v.address, ...v.report, measurements: v.measurements.map((m) => `${m.label}: ${m.value} ${m.unit}`), checklist: v.checklist, qsNotes: v.qsNotes }, catalogue: slim(s.materials) });
  const d: ScopeDraft = { at: now(), model, summary: data.summary, scope: data.scope, missing: data.missing, reviewed: false, materials: dedupe(data.materials).map((m) => ({ materialId: m.materialId, qty: m.quantity !== null && m.quantity > 0 ? m.quantity : null, basis: m.basis })) };
  s.setVisitDraft(visitId, d);
}
const dedupe = <T extends { materialId: string }>(xs: T[]) => xs.filter((x, i) => xs.findIndex((y) => y.materialId === x.materialId) === i);

export async function parseSourcing(request: string) {
  const s = S();
  const { data, model } = await callAI<ParseResult>("sourcing-parse", { request, today: today(), catalogue: slim(s.materials) });
  const lines: ReqLine[] = [], unmatched: string[] = [];
  data.lines.forEach((l, i) => { const m = s.materials.find((x) => x.id === l.materialId); if (!m) { unmatched.push(l.requested); return; } lines.push({ id: `l${i}`, materialId: m.id, description: m.name, spec: l.specification || m.spec, qty: l.quantity ?? 0, unit: m.unit }); });
  return { ...data, parsed: lines, unmatched, model };
}

export async function recommendSourcing(id: ID, rows: OfferRow[], plans: Plan[]) {
  const s = S(), r = s.sourcing.find((x) => x.id === id)!;
  const { data, model } = await callAI<RecommendResult>("sourcing-recommend", {
    requirements: { deliveryTown: r.town, requiredDate: r.requiredDate ?? null, budget: r.budget ?? null, quality: r.quality, conditions: r.conditions, lines: r.lines.map((l) => ({ material: l.description, spec: l.spec, qty: l.qty, unit: l.unit })) },
    offers: rows.map((x) => ({ offerId: x.offer.id, supplier: x.supplier.name, material: x.material.name, requiredSpec: x.material.spec, offeredSpec: x.offer.spec, meetsSpec: x.meetsSpec, qty: x.line.qty, stock: x.offer.stock, unitPrice: x.offer.price, materialSubtotal: x.subtotal, deliveryCost: x.delivery, landedCost: x.landed, landedPerUnit: x.landedUnit, distanceKm: x.km, leadDays: x.offer.leadDays, meetsRequiredDate: x.onTime, documentation: x.offer.docs, onTimeDeliveryPct: onTimePct(x.supplier), preferredSupplier: x.supplier.preferred, issues: x.issues })),
    plans: plans.map((p) => ({ key: p.key, name: p.name, description: p.description, materials: p.materials, delivery: p.delivery, total: p.total, leadDays: p.leadDays, complete: p.complete, issues: p.issues, suppliers: p.suppliers, orders: p.selections.map((x) => ({ supplier: s.suppliers.find((y) => y.id === x.supplierId)?.name, material: s.materials.find((y) => y.id === x.materialId)?.name, qty: x.qty })), differenceFromLowest: cents(p.total - (plans.find((y) => y.key === "best-value")?.total ?? p.total)) })),
  });
  // Application checks take priority: an option that fails specification or stock is never presented as recommended.
  const plan = plans.find((p) => p.key === data.planKey && p.complete) ?? plans.find((p) => p.complete) ?? plans[0];
  const rec: AIRecommendation = { at: now(), model, ...data, planKey: plan.key, offerNotes: data.offerNotes.filter((n, i) => data.offerNotes.findIndex((y) => y.offerId === n.offerId) === i).map((n) => { const row = rows.find((x) => x.offer.id === n.offerId); return row && !row.meetsSpec ? { ...n, verdict: "Not suitable" as const } : n; }) };
  s.setRecommendation(id, rec);
}

export const draftRFQ = (lines: ReqLine[], town: string, dueDate: string) => { const s = S(), u = s.employees.find((e) => e.id === s.session.userId); return callAI<MessageResult>("rfq", { rfq: { from: u?.name, role: u?.title, company: "Black Mahogany Construction", deliveryLocation: town, respondBy: dueDate, items: lines.map((l) => ({ material: l.description, spec: l.spec, qty: l.qty, unit: l.unit })) } }); };

export async function draftEstimate(quoteId: ID) {
  const s = S(), q = s.quotations.find((x) => x.id === quoteId)!, e = s.enquiries.find((x) => x.id === q.enquiryId), v = s.visits.find((x) => x.id === q.visitId || (q.enquiryId && x.enquiryId === q.enquiryId));
  const src = s.sourcing.filter((r) => r.selections.length && (r.quotationId === q.id || (q.enquiryId && r.enquiryId === q.enquiryId)));
  const related = new Set([q.id, q.enquiryId, v?.id, ...src.map((r) => r.id)].filter(Boolean));
  const { data, model } = await callAI<EstimateResult>("estimate", {
    project: { title: q.title, scope: q.scope, customerRequirement: e?.description, projectType: e?.projectType, location: q.address || q.town, budget: e?.budget ?? null },
    assessment: v ? { ...v.report, measurements: v.measurements.map((m) => `${m.label}: ${m.value} ${m.unit}`), qsNotes: v.qsNotes, materials: v.draft?.materials } : null,
    selections: src.flatMap((r) => r.selections.map((x) => ({ materialId: x.materialId, qty: x.qty, supplier: s.suppliers.find((y) => y.id === x.supplierId)?.name }))),
    documents: s.documents.filter((d) => d.refs.some((r) => related.has(r.id)) && d.category !== "Site assessment report").slice(0, 3).map((d) => ({ name: d.name, text: d.text.slice(0, 6000) })),
    comparables: s.quotations.filter((x) => x.status === "Accepted" && x.id !== q.id).slice(0, 4).map((x) => ({ title: x.title, scope: x.scope, netValue: quoteTotals(x).net, resources: x.lines.filter((l) => l.section !== "Materials").map((l) => `${l.description}: ${l.qty} ${l.unit}`), materials: x.lines.filter((l) => l.section === "Materials").map((l) => `${l.description}: ${l.qty} ${l.unit}`) })),
    catalogue: slim(s.materials), rates: RATES.map((r) => ({ key: r.key, section: r.section, description: r.description, unit: r.unit })),
  });
  const have = new Set(q.lines.filter((l) => l.source !== "AI draft").map((l) => l.materialId).filter(Boolean));
  const lines: Omit<CostLine, "id">[] = [];
  for (const m of dedupe(data.materials)) { const mat = s.materials.find((x) => x.id === m.materialId); if (!mat || have.has(mat.id)) continue; lines.push({ section: "Materials", description: mat.name, materialId: mat.id, unit: mat.unit, qty: Math.max(0, m.quantity ?? 0), unitCost: mat.price, discountPct: 0, source: "AI draft", verify: true, basis: m.basis }); }
  for (const x of data.resources) { const r = RATES.find((y) => y.key === x.rateKey); if (!r || lines.some((l) => l.description === r.description) || q.lines.some((l) => l.source !== "AI draft" && l.description === r.description)) continue; lines.push({ section: r.section, description: r.description, unit: r.unit, qty: Math.max(0, x.quantity ?? 0), unitCost: r.cost, discountPct: 0, source: "AI draft", verify: true, basis: x.basis }); }
  return { ...data, lines, model };
}

export const draftMessage = (channel: string, purpose: string, context: unknown) => { const s = S(); return callAI<MessageResult>("message", { channel, purpose, context: { ...(context as object), employee: s.employees.find((e) => e.id === s.session.userId)?.name, company: "Black Mahogany Construction" } }); };
export const describeMaterial = (description: string) => callAI<CatalogueResult>("catalogue", { description });

export async function summariseProject(id: ID) {
  const s = S(), p = s.projects.find((x) => x.id === id)!, f = projectFinance(p), fin = s.allowed("viewFinance");
  const { data, model } = await callAI<ProjectSummaryResult>("project-summary", { project: { ref: p.ref, name: p.name, status: p.status, progressPct: p.progress, start: p.startDate, end: p.endDate, today: today(), scope: p.scope, costs: { materials: f.materials, categories: f.categories, budget: f.budget, actual: f.actual, forecast: f.forecast, ...(fin ? { value: p.value, forecastProfit: f.profit } : {}) }, attention: projectAttention(p, s), milestones: p.milestones, siteReports: p.reports.slice(0, 5).map((r) => r.text), tasks: s.tasks.filter((t) => t.refs.some((r) => r.id === id)).map((t) => ({ title: t.title, status: t.status, due: t.due })), orders: s.orders.filter((o) => o.projectId === id).map((o) => ({ ref: o.ref, supplier: s.suppliers.find((x) => x.id === o.supplierId)?.name, status: o.status, expected: o.expectedDate, overdue: orderOverdue(o), outstanding: o.lines.filter((l) => l.received < l.qty).map((l) => `${cents(l.qty - l.received)} ${l.unit} ${l.description}`) })) } });
  s.patch("projects", id, { aiSummary: { at: now(), model, ...data } }, "AI project summary prepared", "ai");
}

export async function analyseDocuments(docs: DocRecord[], mode: DocMode) {
  const { data, model } = await callAI<DocumentResult>("document", { mode, documents: docs.map((d) => ({ name: d.name, category: d.category, text: d.text.slice(0, docs.length > 1 ? 24000 : 50000) })), catalogue: slim(S().materials) });
  return { ...data, model };
}

/** A 15-tonne reference load makes landed costs comparable when no quantity is given. */
const refQty = (m: Material) => { if (!m.massKg) return 5; const q = 15000 / m.massKg; const p = 10 ** Math.floor(Math.log10(Math.max(q, 1))); return Math.max(1, Math.round(q / p) * p); };

/** The record snapshot an assistant may use. Financial figures are withheld from roles without access. */
export function assistantRecords(key: AssistantKey, town: string) {
  const s = S(), fin = s.allowed("viewFinance"), name = (id?: ID) => s.suppliers.find((x) => x.id === id)?.name, cust = (id: ID) => { const c = s.customers.find((x) => x.id === id); return c?.company || c?.name; };
  const projects = s.projects.map((p) => { const f = projectFinance(p); return { id: p.id, ref: p.ref, name: p.name, customer: cust(p.customerId), status: p.status, progressPct: p.progress, end: p.endDate, manager: s.employees.find((e) => e.id === p.managerId)?.name, materialBudget: f.materials.budget, materialActual: f.materials.actual, overMaterialBudget: f.materialOver, ...(fin ? { value: p.value, costBudget: f.budget, costActual: f.actual, forecastProfit: f.profit } : { financials: "restricted" }), attention: projectAttention(p, s) }; });
  const quotations = s.quotations.filter((q) => key !== "business" || !["Expired"].includes(q.status)).map((q) => ({ id: q.id, ref: q.ref, title: q.title, customer: cust(q.customerId), status: q.status, validUntil: q.validUntil, ...(fin ? { netExclVat: quoteTotals(q).net } : {}) }));
  const orders = s.orders.filter(orderOpen).map((o) => ({ id: o.id, ref: o.ref, supplier: name(o.supplierId), project: s.projects.find((p) => p.id === o.projectId)?.ref, status: o.status, expected: o.expectedDate, overdue: orderOverdue(o), total: orderTotal(o), received: orderReceived(o), outstanding: o.lines.filter((l) => l.received < l.qty).map((l) => `${cents(l.qty - l.received)} ${l.unit} ${l.description}`) }));
  const procurement = s.procurement.filter((p) => !["Completed", "Ordered"].includes(p.status)).map((p) => ({ id: p.id, ref: p.ref, title: p.title, status: p.status, requiredDate: p.requiredDate, total: procTotal(p) }));
  const tasks = s.tasks.filter((t) => t.status !== "Done").map((t) => ({ title: t.title, status: t.status, due: t.due, overdue: t.due < today(), priority: t.priority, assignee: s.employees.find((e) => e.id === t.assigneeId)?.name }));
  const offers = () => s.materials.filter((m) => !m.archived).flatMap((m) => { const qty = refQty(m); return compareOffers(s, [{ id: "r", materialId: m.id, description: m.name, spec: m.spec, qty, unit: m.unit }], town).map((r) => ({ materialId: m.id, material: m.name, requiredSpec: m.spec, supplierId: r.supplier.id, supplier: r.supplier.name, offeredSpec: r.meetsSpec ? "meets" : r.offer.spec, unitPrice: r.offer.price, stock: r.offer.stock, leadDays: r.offer.leadDays, docs: r.offer.docs, refQty: `${qty} ${m.unit}`, delivery: r.delivery, landedPerUnit: r.landedUnit })); });
  const suppliers = s.suppliers.filter((x) => !x.archived).map((x) => ({ id: x.id, name: x.name, town: x.town, categories: x.categories, terms: x.terms, preferred: x.preferred, onTimePct: onTimePct(x) }));
  const sourcing = s.sourcing.map((r) => ({ id: r.id, ref: r.ref, title: r.title, status: r.status, town: r.town, lines: r.lines.map((l) => `${l.qty} ${l.unit} ${l.description}`), selected: r.selections.map((x) => `${name(x.supplierId)}: ${x.qty}`), recommendation: r.recommendation?.summary }));
  const base = { today: today(), userRole: ROLE_LABEL[s.session.role], deliveryTownForLandedCosts: town };
  const m = dashboardMetrics(s);
  switch (key) {
    case "sourcing": return { ...base, offers: offers(), suppliers, sourcing };
    case "estimating": return { ...base, catalogue: slim(s.materials).map((x) => ({ ...x, price: s.materials.find((y) => y.id === x.id)!.price })), rates: RATES, quotations: s.quotations.filter((q) => ["Draft", "Awaiting approval", "Accepted"].includes(q.status)).slice(0, 14).map((q) => ({ id: q.id, ref: q.ref, title: q.title, status: q.status, scope: q.scope, missing: q.missing, lines: q.lines.map((l) => `${l.section}: ${l.description}, ${l.qty} ${l.unit} at R ${l.unitCost}`), ...(fin ? { totals: quoteTotals(q) } : {}) })), assessments: s.visits.filter((v) => v.status === "Completed").slice(0, 8).map((v) => ({ id: v.id, ref: v.ref, site: v.address, report: v.report, measurements: v.measurements })) };
    case "procurement": return { ...base, procurement: s.procurement.map((p) => ({ id: p.id, ref: p.ref, title: p.title, status: p.status, requiredDate: p.requiredDate, total: procTotal(p) })), orders, suppliers, offers: offers().filter((o) => s.orders.some((x) => orderOpen(x) && x.lines.some((l) => l.materialId === o.materialId))), expenditureCommitted: m.procurementCommitted };
    case "admin": return { ...base, customers: s.customers.filter((c) => !c.archived).map((c) => ({ id: c.id, name: c.name, company: c.company })), enquiries: s.enquiries.filter((e) => !["Won", "Lost"].includes(e.status)).map((e) => ({ id: e.id, ref: e.ref, customer: cust(e.customerId), title: e.title, status: e.status, nextAction: e.nextAction })), projects, quotations, orders, tasks, suppliers, visits: s.visits.filter((v) => ["Scheduled", "Approved"].includes(v.status)).map((v) => ({ id: v.id, ref: v.ref, customer: cust(v.customerId), start: v.start, payment: v.payment })), recentMessages: s.communications.slice(0, 15).map((c) => ({ subject: c.subject, body: c.body.slice(0, 300), direction: c.direction })) };
    default: { const cem = s.materials.find((x) => x.id === "mat-cem-425n"); return { ...base, metrics: fin ? m : { activeProjects: m.activeProjects, newEnquiries: m.newEnquiries, awaitingApproval: m.awaitingApproval, outstandingOrders: m.outstandingOrders }, projects, quotations, procurement, orders, tasks, suppliers, savings: sourcingSavings(s).map((x) => ({ request: x.request.ref, averageSuitable: x.average, chosenOrBest: x.cost, saving: x.saving })), materialLandedCosts: offers().filter((o) => /cement|G5|Crusher stone 19|block 140|Rebar|30 MPa/i.test(o.material) || o.materialId === cem?.id), openEnquiries: s.enquiries.filter((e) => !["Won", "Lost"].includes(e.status)).map((e) => ({ id: e.id, ref: e.ref, title: e.title, status: e.status, nextAction: e.nextAction })) }; }
  }
}

const HREF: Record<string, (id: string) => string> = { enquiry: (i) => `/enquiries/${i}`, customer: (i) => `/customers/${i}`, supplier: (i) => `/suppliers/${i}`, material: (i) => `/catalogue/${i}`, sourcing: (i) => `/sourcing/${i}`, visit: (i) => `/site-visits/${i}`, quotation: (i) => `/quotations/${i}`, procurement: (i) => `/procurement/${i}`, po: (i) => `/procurement/orders/${i}`, project: (i) => `/projects/${i}` };
export const hrefFor = (type: string, id: string) => HREF[type]?.(id);
export function recordExists(type: string, id: string) {
  const s = S(); const map: Record<string, { id: string }[]> = { enquiry: s.enquiries, customer: s.customers, supplier: s.suppliers, material: s.materials, sourcing: s.sourcing, visit: s.visits, quotation: s.quotations, procurement: s.procurement, po: s.orders, project: s.projects };
  return Boolean(map[type]?.some((x) => x.id === id));
}

export async function askAssistant(key: AssistantKey, question: string, town: string) {
  const s = S(); const history = s.chats[key].filter((m) => !m.error).map((m) => ({ role: m.role, text: m.text }));
  const records = assistantRecords(key, town);
  s.addChat(key, { role: "user", text: question });
  const { data, model } = await callAI<AssistantResult>("assistant", { assistant: key, question, history, records });
  const msg: Omit<ChatMsg, "id" | "at"> = { role: "assistant", text: data.answer, basis: data.basis, followUps: data.followUps.slice(0, 3), model, links: data.links.filter((l) => recordExists(l.type, l.id)).slice(0, 6).map((l) => ({ href: hrefFor(l.type, l.id)!, label: l.label, meta: l.meta })), proposals: data.proposedTasks.slice(0, 6).map((t) => ({ ...t, type: t.type as "Task", role: t.role as AppRole, priority: t.priority as "Medium", dueInDays: Math.max(0, Math.min(60, Math.round(t.dueInDays))) })) };
  s.addChat(key, msg);
}
