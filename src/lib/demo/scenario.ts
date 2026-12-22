import type { CostLine, EnquiryAnalysis, ID, ScopeDraft, SiteVisit } from "@/lib/types";
import { useApp } from "@/lib/store";
import { PRIMARY, PRIMARY_REQUEST } from "@/lib/data/seed";
import { RATES, SAMPLE_MODEL } from "@/lib/data/reference";
import { today } from "@/lib/engines/sourcing";

const S = () => useApp.getState();
const inDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

/** Records belonging to the guided scenario, found through their links. */
export function scenario() {
  const s = S(), eid = PRIMARY.enquiry;
  const enquiry = s.enquiries.find((e) => e.id === eid), visit = s.visits.find((v) => v.enquiryId === eid && v.status !== "Cancelled"), quote = s.quotations.find((q) => q.enquiryId === eid);
  const sourcing = s.sourcing.find((r) => r.enquiryId === eid || (quote && r.quotationId === quote.id)), project = s.projects.find((p) => quote && p.quotationId === quote.id);
  const procurement = s.procurement.find((p) => p.status !== "Rejected" && ((project && p.projectId === project.id) || (sourcing && p.sourcingId === sourcing.id))), orders = s.orders.filter((o) => o.status !== "Cancelled" && procurement && o.requestId === procurement.id);
  return { enquiry, visit, quote, sourcing, project, procurement, orders };
}

export const SAMPLE_REPORT: SiteVisit["report"] = {
  ground: "Firm silty gravel to about 0.5 m over weathered dolerite. No groundwater seen on the day.", access: "Direct access from Summit Road. Space for one 30 t truck to turn if the entrance stays clear.",
  services: "Old water pipe crosses the entrance at about 0.7 m deep. Electrical cable route is not confirmed.", risks: "Public traffic at the entrance. Unconfirmed cable route. Open trenches need barricading.",
  observations: "The gatehouse platform is cleared. The boundary wall line is pegged. Levels fall about 300 mm across the platform.", recommendations: "Detect services before excavation. Obtain a density test on the platform. Structural details to be confirmed by the appointed professional engineer.",
};
export const SAMPLE_MEASUREMENTS: [string, string, string][] = [["Gatehouse platform", "12 x 10", "m"], ["Boundary wall length", "100", "m"], ["Boundary wall height", "1.6", "m"], ["Cement 42.5N allowance", "500", "bag"], ["Crusher stone 19 mm allowance", "30", "ton"], ["Concrete block 140 mm allowance", "2000", "each"], ["G5 subbase gravel", "180", "ton"], ["Readymix concrete 30 MPa", "24", "m³"], ["Washed river sand", "45", "ton"], ["Welded mesh Ref 395", "10", "sheet"]];

const analysis: Omit<EnquiryAnalysis, "at"> = {
  model: SAMPLE_MODEL, summary: "Kgosi Ridge Estates needs a contractor for the entrance civil works at a residential estate in Midrand: a gatehouse platform and surface bed, a concrete block boundary wall and a short access road with drainage.",
  requirements: ["Compacted platform and concrete surface bed for the gatehouse", "Concrete block boundary wall on strip footings", "Short section of access road with drainage"], missing: ["Budget", "Drawings and levels", "Position of existing services", "Required start and completion dates", "Soil or geotechnical report"],
  questions: ["Do you have layout drawings, levels or an engineer's design?", "What budget has been set aside for the entrance works?", "When must the entrance be ready for use?", "Is there a services drawing for the entrance?"], nextSteps: ["Schedule a charged site visit", "Request drawings and service information", "Assign an engineer"], furtherAssessment: "Site visit recommended", assessmentReason: "Quantities, ground conditions and service positions cannot be confirmed from the enquiry alone.",
  draftResponse: "Dear Nomvula\n\nThank you for your enquiry about the Kgosi Ridge entrance works. To prepare an accurate quotation, our engineer needs to visit the site. The site visit fee is payable before the visit is confirmed.\n\nPlease send any drawings, levels, services information and your preferred start date.\n\nKind regards\nBlack Mahogany Construction", review: "Pending",
};
const draft: Omit<ScopeDraft, "at"> = {
  model: SAMPLE_MODEL, reviewed: false, summary: "The site suits the proposed works. The cable route and an old water pipe at the entrance must be confirmed before excavation.",
  scope: "1. Establish site and detect existing services.\n2. Prepare and compact the 12 m x 10 m gatehouse platform with G5 subbase.\n3. Cast the reinforced concrete surface bed.\n4. Excavate strip footings and build about 100 m of concrete block boundary wall, 1.6 m high.\n5. Clean and reinstate the entrance area on completion.",
  missing: ["Confirmed electrical cable route", "Structural details for footings and surface bed", "Access road length and drainage levels"],
  materials: [["cem-425n", 500], ["cru-19", 30], ["blk-140", 2000], ["agg-g5", 180], ["rmx-30", 24], ["snd-river", 45], ["reb-395", 10]].map(([k, qty]) => ({ materialId: `mat-${k}`, qty: Number(qty), basis: "Recorded in the engineer's site measurements" })),
};
const RES: [string, number][] = [["lab-foreman", 15], ["lab-skilled", 48], ["lab-general", 90], ["lab-survey", 2], ["pl-tlb", 7], ["pl-roller", 3], ["pl-pump", 1], ["pl-tipper", 4], ["tr-lowbed", 2], ["sub-lab", 1], ["sub-elec", 1], ["est-camp", 1], ["est-safety", 1]];

export function fillReport(id: ID) {
  const v = S().visits.find((x) => x.id === id)!;
  S().patch("visits", id, { report: { ...SAMPLE_REPORT }, measurements: SAMPLE_MEASUREMENTS.map(([label, value, unit], i) => ({ id: `ms-${i}`, label, value, unit })), checklist: v.checklist.map((c) => ({ ...c, done: true })), photos: v.photos.length ? v.photos : ["Site entrance", "Gatehouse platform", "Boundary wall line"].map((name, i) => ({ id: `ph-${i}`, name })), qsNotes: "Allow for service detection before excavation." });
}

/** Each stage completes one part of the scenario, and does nothing if it is already done. */
const STAGES: (() => void)[] = [
  () => {},
  /* 1 enquiry received */ () => void S().receivePrimary(),
  /* 2 analysed */ () => { if (!scenario().enquiry!.analysis) S().setAnalysis(PRIMARY.enquiry, { ...analysis, at: new Date().toISOString() }); },
  /* 3 visit booked */ () => { const { enquiry: e, visit } = scenario(); if (e!.analysis!.review === "Pending") S().reviewAnalysis(e!.id, "Approved"); if (!visit) S().scheduleVisit({ enquiryId: e!.id, start: new Date(`${inDays(2)}T09:00:00`).toISOString(), fee: S().settings.visits.fee, hours: 2, address: e!.address, town: e!.town }); },
  /* 4 paid and assigned */ () => { const v = scenario().visit!; for (let i = 0; i < 3; i++) S().advancePayment(v.id); if (v.status === "Scheduled") S().approveVisit(v.id, "emp-eng"); },
  /* 5 assessed */ () => { const v = scenario().visit!; if (v.status !== "Completed") { if (!v.report.ground) fillReport(v.id); S().completeVisit(v.id); } },
  /* 6 scope */ () => { const v = scenario().visit!; if (!v.draft) S().setVisitDraft(v.id, { ...draft, at: new Date().toISOString() }); },
  /* 7 with QS */ () => { const { visit: v, quote } = scenario(); if (!v!.submittedToQs || !quote) S().submitVisitToQs(v!.id); },
  /* 8 sourcing request */ () => { const { sourcing, quote } = scenario(); if (sourcing) return; const ms = S().materials; S().createSourcing({ title: "Kgosi Ridge entrance materials", text: PRIMARY_REQUEST, town: "Midrand", address: "Plot 41, Summit Road, Midrand", requiredDate: inDays(10), enquiryId: PRIMARY.enquiry, quotationId: quote?.id, interpretedBy: SAMPLE_MODEL, lines: ([["cem-425n", 500], ["cru-19", 30], ["blk-140", 2000]] as const).map(([k, qty], i) => { const m = ms.find((x) => x.id === `mat-${k}`)!; return { id: `l${i}`, materialId: m.id, description: m.name, spec: m.spec, qty, unit: m.unit }; }) }); },
  /* 9 suppliers selected */ () => { const r = scenario().sourcing!; if (!r.selections.length) S().choosePlan(r.id, "best-value"); },
  /* 10 estimate built */ () => {
    const { quote: q, sourcing: r } = scenario(); if (q!.status !== "Draft") return;
    if (!q!.lines.some((l) => l.source === "Supplier offer")) S().applySourcingToQuote(r!.id, q!.id);
    const cur = scenario().quote!;
    if (cur.lines.some((l) => l.section === "Labour")) return;
    const have = new Set(cur.lines.map((l) => l.materialId)), ms = S().materials;
    const lines: Omit<CostLine, "id">[] = [...draft.materials.filter((m) => !have.has(m.materialId)).map((m) => { const x = ms.find((y) => y.id === m.materialId)!; return { section: "Materials" as const, description: x.name, materialId: x.id, unit: x.unit, qty: m.qty ?? 0, unitCost: x.price, discountPct: 0, source: "Catalogue" as const, basis: m.basis }; }), ...RES.map(([k, qty]) => { const x = RATES.find((y) => y.key === k)!; return { section: x.section, description: x.description, unit: x.unit, qty, unitCost: x.cost, discountPct: 0, source: "Manual" as const, basis: "Planning allowance" }; })];
    S().addQuoteLines(cur.id, lines, { missing: draft.missing, assumptions: "Quantities follow the engineer's site assessment and are subject to remeasurement.", exclusions: "Rock excavation, relocation of services, professional design fees and municipal approvals." });
  },
  /* 11 approved and sent */ () => { if (["Rejected", "Expired"].includes(scenario().quote!.status)) S().reviseQuote(scenario().quote!.id, "Revised for the guided demonstration"); const q = scenario().quote!; if (q.status === "Draft") { const zero = q.lines.filter((l) => l.qty <= 0); if (zero.length) S().editQuote(q.id, { lines: q.lines.filter((l) => l.qty > 0) }); S().submitQuote(q.id); } S().approveQuote(q.id); S().sendQuote(q.id); },
  /* 12 accepted */ () => S().decideQuote(scenario().quote!.id, true),
  /* 13 project */ () => { const { quote: q, project } = scenario(); if (!project) S().convertQuote(q!.id, "emp-pm", inDays(14), 10); },
  /* 14 purchase request approved */ () => { const { procurement: p0, project } = scenario(); const id = p0?.id ?? S().procurementFromProject(project!.id); if (!id) return; const st = () => S().procurement.find((x) => x.id === id)!.status; if (st() !== "Supplier selected") S().compareProcurement(id); S().submitProcurement(id); S().decideProcurement(id, true); },
  /* 15 orders issued */ () => S().createOrders(scenario().procurement!.id) as unknown as void,
  /* 16 delivered */ () => { for (const o of scenario().orders) { S().confirmOrder(o.id); S().scheduleDelivery(o.id, today()); const x = S().orders.find((y) => y.id === o.id)!; S().receiveGoods(o.id, x.lines.map((l) => ({ lineId: l.id, qty: l.qty - l.received })), "Received in full and checked"); } },
];

/** Complete any earlier stages that were skipped, so every guided step opens on real records. Returns true if anything was prepared. */
export function prepareTo(stage: number) {
  const before = S().activities[0]?.id;
  if (stage > 0 && S().session.role !== "director") S().switchRole("director");
  for (let i = 1; i <= stage; i++) STAGES[i]();
  return S().activities[0]?.id !== before;
}
