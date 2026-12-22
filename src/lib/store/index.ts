"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import type {
  AIRecommendation, AppRole, AppNotification, Activity, AssistantKey, CallRecord, Channel, ChatMsg, Communication, CostLine, Customer, DataState, DocRecord, Enquiry, EnquiryAnalysis, EntityRef, ID, Material, Offer,
  PermissionFlag, Pricing, ProcLine, ProcurementRequest, Project, PurchaseOrder, Quotation, ReqLine, RFQ, ScopeDraft, Settings, SiteVisit, SourcingRequest, Supplier, Task,
} from "@/lib/types";
import { buildSeed, PRIMARY } from "@/lib/data/seed";
import { DEMO_USERS } from "@/lib/data/settings";
import { cents, quoteTotals } from "@/lib/engines/costing";
import { buildPlans, compareOffers, deliveryCost, landedUnit, planByKey, pricePlan, today } from "@/lib/engines/sourcing";
import { rng, uid } from "@/lib/utils";
import { clearFiles } from "@/lib/files";

export type Collection = "customers" | "enquiries" | "suppliers" | "materials" | "sourcing" | "visits" | "quotations" | "procurement" | "orders" | "projects" | "tasks" | "documents" | "rfqs";
type Row<K extends Collection> = DataState[K][number];
const REF_TYPE: Record<Collection, EntityRef["type"]> = { customers: "customer", enquiries: "enquiry", suppliers: "supplier", materials: "material", sourcing: "sourcing", visits: "visit", quotations: "quotation", procurement: "procurement", orders: "po", projects: "project", tasks: "task", documents: "document", rfqs: "rfq" };

export interface EnquiryInput { customerId?: ID; customer?: { name: string; company?: string; email?: string; phone?: string; town?: string; type?: string }; source: Enquiry["source"]; projectType: string; title: string; description: string; town: string; address?: string; budget?: number; timeframe?: string; priority?: Enquiry["priority"]; assignedId?: ID }
export interface ReceiveLine { lineId: ID; qty: number }

export interface AppState extends DataState {
  session: { loggedIn: boolean; role: AppRole; userId: ID; remember: boolean };
  demo: { active: boolean; step: number; hidden: boolean; coreOnly: boolean };
  login: (role: AppRole, remember?: boolean) => void; logout: () => void; switchRole: (r: AppRole) => void;
  startDemo: () => void; setDemo: (p: Partial<AppState["demo"]>) => void; resetAll: () => void;
  allowed: (f: PermissionFlag) => boolean;
  patch: <K extends Collection>(c: K, id: ID, p: Partial<Row<K>>, logText?: string, kind?: Activity["kind"]) => void;
  addNote: (c: "customers" | "enquiries" | "suppliers", id: ID, text: string) => void;
  log: (text: string, refs: EntityRef[], kind?: Activity["kind"], actor?: Activity["actorId"]) => void;
  notify: (n: Omit<AppNotification, "id" | "at" | "read">, group?: keyof Settings["notifications"]) => void;
  createCustomer: (c: Partial<Customer> & { name: string }) => ID;
  createEnquiry: (i: EnquiryInput, id?: ID) => ID;
  receivePrimary: () => ID;
  setAnalysis: (id: ID, a: EnquiryAnalysis) => void; reviewAnalysis: (id: ID, review: "Approved" | "Dismissed") => void;
  scheduleVisit: (v: { enquiryId?: ID; customerId?: ID; start: string; fee: number; hours: number; engineerId?: ID; address: string; town: string }) => ID;
  advancePayment: (id: ID) => void; approveVisit: (id: ID, engineerId: ID) => void; completeVisit: (id: ID) => void; setVisitDraft: (id: ID, d: ScopeDraft) => void; submitVisitToQs: (id: ID) => ID;
  createQuotation: (q: { customerId: ID; title: string; town: string; address?: string; enquiryId?: ID; visitId?: ID; scope?: string }) => ID;
  addQuoteLines: (id: ID, lines: Omit<CostLine, "id">[], opts?: { replaceAI?: boolean; missing?: string[]; assumptions?: string; exclusions?: string; scope?: string }) => void;
  editQuote: (id: ID, p: Partial<Pick<Quotation, "scope" | "assumptions" | "exclusions" | "terms" | "lines" | "title" | "validUntil">> & { pricing?: Partial<Pricing> }) => boolean;
  submitQuote: (id: ID) => void; approveQuote: (id: ID) => boolean; returnQuote: (id: ID, note: string) => boolean; reviseQuote: (id: ID, note: string) => void; sendQuote: (id: ID) => void; decideQuote: (id: ID, accept: boolean, note?: string) => void; convertQuote: (id: ID, managerId: ID, start: string, weeks: number) => ID | null;
  createSourcing: (s: Partial<SourcingRequest> & { title: string; town: string; lines: ReqLine[] }) => ID;
  choosePlan: (id: ID, planKey: string) => void; chooseOffer: (id: ID, lineId: ID, offerId: ID) => void; setRecommendation: (id: ID, r: AIRecommendation) => void; clearSelection: (id: ID) => void;
  applySourcingToQuote: (sourcingId: ID, quoteId: ID) => number;
  createRFQ: (r: { sourcingId?: ID; supplierIds: ID[]; lines: ReqLine[]; message: string; dueDate: string; town: string; id?: ID }) => ID; sendRFQ: (id: ID) => void; simulateResponse: (rfqId: ID, supplierId: ID) => void; decideSupplierQuote: (id: ID, accept: boolean) => void;
  saveSupplier: (s: Partial<Supplier> & { name: string }, id?: ID) => ID; saveMaterial: (m: Partial<Material> & { name: string }, id?: ID) => ID; importMaterials: (rows: (Partial<Material> & { name: string })[]) => { created: number; updated: number }; saveOffer: (o: Partial<Offer> & { supplierId: ID; materialId: ID; price: number }) => void;
  createProcurement: (p: { title: string; lines: Omit<ProcLine, "id">[]; projectId?: ID; quotationId?: ID; sourcingId?: ID; requiredDate: string; town: string; delivery?: ProcurementRequest["delivery"] }) => ID;
  procurementFromSourcing: (sourcingId: ID, projectId?: ID) => ID; procurementFromProject: (projectId: ID) => ID;
  compareProcurement: (id: ID) => void; setProcLineOffer: (id: ID, lineId: ID, offerId: ID) => void; submitProcurement: (id: ID) => void; decideProcurement: (id: ID, approve: boolean, note?: string) => boolean; createOrders: (id: ID) => ID[];
  confirmOrder: (id: ID) => void; scheduleDelivery: (id: ID, date: string) => void; receiveGoods: (id: ID, lines: ReceiveLine[], note: string) => void; cancelOrder: (id: ID) => void;
  addExpense: (projectId: ID, e: { category: string; amount: number; description: string; at?: string }) => void; addClaim: (projectId: ID, amount: number, description: string) => void; addReport: (projectId: ID, text: string) => void; toggleMilestone: (projectId: ID, mId: ID) => void; addMilestone: (projectId: ID, title: string, due: string) => void;
  createTask: (t: Partial<Task> & { title: string; assigneeId: ID; due: string }) => ID; setTaskStatus: (id: ID, s: Task["status"]) => void; deleteTask: (id: ID) => void;
  sendMessage: (m: { channel: Channel; party: Communication["party"]; subject: string; body: string; refs?: EntityRef[] }) => ID; receiveMessage: (m: { channel: Channel; party: Communication["party"]; subject: string; body: string; refs?: EntityRef[] }) => ID; markThreadRead: (partyId: ID) => void;
  saveCall: (c: Omit<CallRecord, "id" | "at">) => ID;
  addDocument: (d: Omit<DocRecord, "id" | "at" | "byId"> & { id?: ID }) => ID; deleteDocument: (id: ID) => void;
  readNotification: (id: ID) => void; readAllNotifications: () => void;
  addChat: (k: AssistantKey, m: Omit<ChatMsg, "id" | "at">) => ID; clearChat: (k: AssistantKey) => void; proposalCreated: (k: AssistantKey, msgId: ID, i: number) => void;
  setSettings: (fn: (s: Settings) => void) => void;
}

const now = () => new Date().toISOString();
const addDays = (n: number, from = new Date()) => { const d = new Date(from); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

/** Discards unreadable saved data and keeps working in memory if storage is full or blocked. */
const safeStorage = {
  getItem: (name: string) => {
    try { const raw = window.localStorage.getItem(name); if (!raw) return null; return JSON.parse(raw); } catch { try { window.localStorage.removeItem(name); } catch { /* storage blocked */ } return null; }
  },
  setItem: (name: string, value: unknown) => { try { window.localStorage.setItem(name, JSON.stringify(value)); } catch { /* storage full: continue in memory */ } },
  removeItem: (name: string) => { try { window.localStorage.removeItem(name); } catch { /* storage blocked */ } },
};

type D = AppState;
const find = <T extends { id: ID }>(list: T[], id?: ID) => list.find((x) => x.id === id);
const log = (s: D, text: string, refs: EntityRef[], kind: Activity["kind"] = "update", actor?: Activity["actorId"]) => { s.activities.unshift({ id: uid("act"), at: now(), actorId: actor ?? s.session.userId, text, refs, kind }); if (s.activities.length > 900) s.activities.length = 900; };
const notify = (s: D, n: Omit<AppNotification, "id" | "at" | "read">, group?: keyof Settings["notifications"]) => { if (group && !s.settings.notifications[group]) return; s.notifications.unshift({ id: uid("ntf"), at: now(), read: false, ...n }); if (s.notifications.length > 120) s.notifications.length = 120; };
const nextRef = (s: D, prefix: string) => { const n = s.counters[prefix] ?? 1; s.counters[prefix] = n + 1; return `${prefix}-${new Date().getFullYear()}-${String(n).padStart(3, "0")}`; };
const ref = (type: EntityRef["type"], id?: ID): EntityRef[] => (id ? [{ type, id }] : []);
const allow = (s: D, f: PermissionFlag) => s.settings.permissions[s.session.role][f];
const qRefs = (q: Quotation) => [...ref("quotation", q.id), ...ref("customer", q.customerId), ...ref("enquiry", q.enquiryId), ...ref("project", q.projectId)];
const pRefs = (p: ProcurementRequest) => [...ref("procurement", p.id), ...ref("project", p.projectId)];
const oRefs = (o: PurchaseOrder) => [...ref("po", o.id), ...ref("supplier", o.supplierId), ...ref("project", o.projectId), ...ref("procurement", o.requestId)];
const message = (s: D, direction: "in" | "out", m: { channel: Channel; party: Communication["party"]; subject: string; body: string; refs?: EntityRef[] }) => { const id = uid("com"); s.communications.unshift({ id, direction, at: now(), read: direction === "out", ...m, refs: m.refs ?? [] }); return id; };
const setEnquiry = (s: D, id: ID | undefined, status: Enquiry["status"], nextAction: string) => { const e = find(s.enquiries, id); if (e) { e.status = status; e.nextAction = nextAction; } };
const priceProc = (s: D, p: ProcurementRequest) => {
  const tons = new Map<ID, number>();
  for (const l of p.lines) if (l.supplierId) tons.set(l.supplierId, (tons.get(l.supplierId) ?? 0) + (l.qty * (find(s.materials, l.materialId)?.massKg ?? 0)) / 1000);
  p.delivery = [...tons].map(([supplierId, t]) => ({ supplierId, amount: deliveryCost(find(s.suppliers, supplierId)!, p.town, t).cost }));
};
const historyLine = (s: D, p: ProcurementRequest, text: string) => p.history.push({ at: now(), text, byId: s.session.userId });
/** Editing is limited to draft revisions so approved quotations are never changed silently. */
const editable = (q?: Quotation) => Boolean(q && q.status === "Draft");

const session = { loggedIn: false, role: "director" as AppRole, userId: DEMO_USERS.director, remember: true };
const demoOff = { active: false, step: 0, hidden: false, coreOnly: false };

export const useApp = create<AppState>()(
  persist(
    immer((set, get) => ({
      ...buildSeed(new Date()),
      session,
      demo: demoOff,

      login: (role, remember = true) => set((s) => void (s.session = { loggedIn: true, role, userId: DEMO_USERS[role], remember })),
      logout: () => set((s) => { s.session.loggedIn = false; s.demo.active = false; }),
      switchRole: (role) => set((s) => { s.session.role = role; s.session.userId = DEMO_USERS[role]; }),
      startDemo: () => { get().resetAll(); set((s) => { s.demo = { ...demoOff, active: true }; s.session.role = "director"; s.session.userId = DEMO_USERS.director; }); },
      setDemo: (p) => set((s) => void Object.assign(s.demo, p)),
      resetAll: () => { void clearFiles(); set((s) => { Object.assign(s, buildSeed(new Date())); s.demo.step = 0; }); },
      allowed: (f) => allow(get(), f),

      patch: (c, id, p, logText, kind = "update") => set((s) => { const row = (s[c] as { id: ID }[]).find((x) => x.id === id); if (!row) return; Object.assign(row, p); if (logText) log(s, logText, ref(REF_TYPE[c], id), kind); }),
      addNote: (c, id, text) => set((s) => { const row = (s[c] as { id: ID; notes: { id: ID; at: string; byId: ID; text: string }[] }[]).find((x) => x.id === id); if (!row) return; row.notes.unshift({ id: uid("note"), at: now(), byId: s.session.userId, text }); log(s, "Internal note added", ref(REF_TYPE[c], id)); }),
      log: (text, refs, kind, actor) => set((s) => log(s, text, refs, kind, actor)),
      notify: (n, g) => set((s) => notify(s, n, g)),

      // ── Customers and enquiries
      createCustomer: (c) => { const id = uid("cus"); set((s) => { s.customers.unshift({ company: "", email: "", phone: "", type: "Commercial", address: "", town: "Pretoria", assignedIds: [], ...c, id, createdAt: now(), notes: [], archived: false }); log(s, `Customer created: ${c.name}`, ref("customer", id), "create"); }); return id; },
      createEnquiry: (i, fixedId) => {
        const id = fixedId ?? uid("enq");
        set((s) => {
          let cid = i.customerId;
          if (!cid && i.customer) { cid = uid("cus"); s.customers.unshift({ id: cid, name: i.customer.name, company: i.customer.company ?? "", email: i.customer.email ?? "", phone: i.customer.phone ?? "", type: i.customer.type ?? "Commercial", address: i.address ?? "", town: i.town, createdAt: now(), assignedIds: [], notes: [], archived: false }); log(s, `Customer created: ${i.customer.name}`, ref("customer", cid), "create"); }
          const c = find(s.customers, cid)!;
          const e: Enquiry = { id, ref: nextRef(s, "ENQ"), customerId: cid!, source: i.source, projectType: i.projectType, title: i.title, description: i.description, town: i.town, address: i.address ?? "", budget: i.budget, timeframe: i.timeframe, receivedAt: now(), status: "New", assignedId: i.assignedId ?? "emp-admin", priority: i.priority ?? "Medium", nextAction: "Run AI enquiry analysis", notes: [], archived: false, unread: true };
          s.enquiries.unshift(e);
          const refs = [...ref("enquiry", id), ...ref("customer", cid)];
          log(s, `Enquiry ${e.ref} received (${i.source.toLowerCase()})`, refs, "create", i.source === "Manual" ? undefined : "system");
          if (i.source !== "Manual") message(s, "in", { channel: i.source === "WhatsApp" ? "WhatsApp" : i.source === "Telephone" ? "Telephone" : "Email", party: { type: "customer", id: cid! }, subject: `Enquiry: ${i.title}`, body: i.description, refs });
          notify(s, { title: `New ${i.source.toLowerCase()} enquiry`, body: `${c.name}: ${i.title}`, href: `/enquiries/${id}`, roles: ["director", "admin", "qs", "engineer"] }, "enquiries");
        });
        return id;
      },
      receivePrimary: () => {
        if (get().enquiries.some((e) => e.id === PRIMARY.enquiry)) return PRIMARY.enquiry;
        return get().createEnquiry({ customerId: PRIMARY.customer, source: "Website", projectType: "Civil construction", title: "Kgosi Ridge entrance civil works", town: "Midrand", address: "Plot 41, Summit Road, Midrand", priority: "High", description: "We are developing Kgosi Ridge, a residential estate in Midrand. We need a contractor for the entrance civil works: a compacted platform and concrete surface bed for the gatehouse, a boundary wall in concrete blocks on strip footings, and a short section of access road with drainage. Some old services may cross the entrance. Please tell us how you work, what a site visit costs and when you could start." }, PRIMARY.enquiry);
      },
      setAnalysis: (id, a) => set((s) => { const e = find(s.enquiries, id); if (!e) return; e.analysis = a; e.unread = false; if (e.status === "New") e.status = "Under review"; e.nextAction = "Review the AI analysis"; log(s, "AI enquiry analysis prepared for review", [...ref("enquiry", id), ...ref("customer", e.customerId)], "ai", "ai"); }),
      reviewAnalysis: (id, review) => set((s) => { const e = find(s.enquiries, id); if (!e?.analysis) return; e.analysis.review = review; if (review === "Approved") { e.nextAction = e.analysis.furtherAssessment === "Site visit recommended" ? "Schedule a charged site visit" : (e.analysis.nextSteps[0] ?? "Contact the customer"); if (e.analysis.missing.length && e.status === "Under review") e.status = "Awaiting information"; } log(s, `AI enquiry analysis ${review.toLowerCase()}`, [...ref("enquiry", id), ...ref("customer", e.customerId)], "status"); }),

      // ── Site visits
      scheduleVisit: (v) => {
        const id = uid("vis");
        set((s) => {
          const e = find(s.enquiries, v.enquiryId);
          const customerId = v.customerId ?? e!.customerId;
          const visit: SiteVisit = { id, ref: nextRef(s, "SV"), enquiryId: v.enquiryId, customerId, start: v.start, hours: v.hours, fee: v.fee, payment: "Not requested", customerConfirmed: false, status: "Scheduled", engineerId: v.engineerId, address: v.address, town: v.town, checklist: s.settings.visits.checklist.map((label) => ({ label, done: false })), measurements: [], photos: [], report: { ground: "", access: "", services: "", risks: "", observations: "", recommendations: "" }, qsNotes: "", submittedToQs: false };
          s.visits.unshift(visit);
          setEnquiry(s, v.enquiryId, "Site visit scheduled", "Request the site visit fee");
          log(s, `Site visit ${visit.ref} scheduled`, [...ref("visit", id), ...ref("enquiry", v.enquiryId), ...ref("customer", customerId)], "create");
          notify(s, { title: "Site visit scheduled", body: `${find(s.customers, customerId)?.name}: ${v.address}`, href: `/site-visits/${id}`, roles: ["director", "admin", "engineer"] }, "enquiries");
        });
        return id;
      },
      advancePayment: (id) => set((s) => {
        const v = find(s.visits, id); if (!v || v.payment === "Payment received") return;
        const refs = [...ref("visit", id), ...ref("customer", v.customerId), ...ref("enquiry", v.enquiryId)];
        const party = { type: "customer" as const, id: v.customerId };
        if (v.payment === "Not requested") { v.payment = "Fee requested"; message(s, "out", { channel: "Email", party, subject: `Site visit fee: ${v.ref}`, body: `The site visit is provisionally booked. The site visit fee is R ${v.fee.toFixed(2)}. The booking is confirmed once payment reflects.`, refs }); log(s, "Site visit fee requested (simulated)", refs, "simulated"); setEnquiry(s, v.enquiryId, "Site visit scheduled", "Await payment confirmation"); }
        else if (v.payment === "Fee requested") { v.payment = "Customer confirmed payment"; v.customerConfirmed = true; message(s, "in", { channel: "WhatsApp", party, subject: "Site visit payment", body: "Good day. We have paid the site visit fee and confirm the appointment.", refs }); log(s, "Customer confirmed payment (simulated)", refs, "simulated", "system"); notify(s, { title: "Customer confirmed payment", body: `${v.ref}: check and mark as received`, href: `/site-visits/${id}`, roles: ["director", "admin"] }, "enquiries"); }
        else { v.payment = "Payment received"; log(s, `Payment of R ${v.fee.toFixed(2)} marked as received (simulated)`, refs, "simulated"); setEnquiry(s, v.enquiryId, "Site visit scheduled", "Approve the visit and assign an engineer"); }
      }),
      approveVisit: (id, engineerId) => set((s) => { const v = find(s.visits, id); if (!v || v.payment !== "Payment received" || !allow(s, "editVisits")) return; v.status = "Approved"; v.engineerId = engineerId; log(s, `Site visit approved and assigned to ${find(s.employees, engineerId)?.name}`, [...ref("visit", id), ...ref("enquiry", v.enquiryId), ...ref("customer", v.customerId)], "status"); setEnquiry(s, v.enquiryId, "Site visit scheduled", "Complete the site assessment"); notify(s, { title: "Site visit assigned", body: `${v.ref}: ${v.address}`, href: `/site-visits/${id}`, roles: ["engineer", "director"] }, "enquiries"); }),
      completeVisit: (id) => set((s) => { const v = find(s.visits, id); if (!v) return; v.status = "Completed"; v.report.submittedAt = now(); log(s, "Site assessment report completed", [...ref("visit", id), ...ref("enquiry", v.enquiryId), ...ref("customer", v.customerId)], "status"); setEnquiry(s, v.enquiryId, "Site visit scheduled", "Prepare the project scope"); }),
      setVisitDraft: (id, d) => set((s) => { const v = find(s.visits, id); if (!v) return; v.draft = d; log(s, "Draft project scope prepared for professional review", [...ref("visit", id), ...ref("enquiry", v.enquiryId)], "ai", "ai"); }),
      submitVisitToQs: (id) => {
        const v = find(get().visits, id)!;
        const existing = get().quotations.find((q) => q.visitId === id || (v.enquiryId && q.enquiryId === v.enquiryId));
        const e = find(get().enquiries, v.enquiryId);
        const qid = existing?.id ?? get().createQuotation({ customerId: v.customerId, title: e?.title ?? `Works at ${v.address}`, town: v.town, address: v.address, enquiryId: v.enquiryId, visitId: id, scope: v.draft?.scope });
        set((s) => { const x = find(s.visits, id)!; x.submittedToQs = true; if (x.draft) x.draft.reviewed = true; log(s, "Assessment submitted to the quantity surveyor", [...ref("visit", id), ...ref("quotation", qid), ...ref("enquiry", v.enquiryId)], "status"); notify(s, { title: "Assessment ready for estimating", body: e?.title ?? v.address, href: `/quotations/${qid}`, roles: ["qs", "director"] }, "quotations"); });
        return qid;
      },

      // ── Quotations
      createQuotation: (i) => {
        const id = uid("quo");
        set((s) => {
          const { validityDays, terms, ...pricing } = s.settings.pricing;
          const q: Quotation = { id, ref: nextRef(s, "Q"), title: i.title, customerId: i.customerId, enquiryId: i.enquiryId, visitId: i.visitId, town: i.town, address: i.address ?? "", status: "Draft", scope: i.scope ?? "", assumptions: "", exclusions: "", terms, lines: [], pricing, missing: [], revision: 1, revisions: [], createdAt: now(), preparedById: s.session.userId, validUntil: addDays(validityDays) };
          s.quotations.unshift(q); setEnquiry(s, i.enquiryId, "Estimating", "Complete the estimate"); log(s, `Estimate ${q.ref} created`, qRefs(q), "create");
        });
        return id;
      },
      addQuoteLines: (id, lines, o = {}) => set((s) => {
        const q = find(s.quotations, id); if (!editable(q) || !q || !allow(s, "editQuotes")) return;
        if (o.replaceAI) q.lines = q.lines.filter((l) => l.source !== "AI draft");
        q.lines.push(...lines.map((l) => ({ ...l, id: uid("ln") })));
        if (o.missing) q.missing = o.missing; if (o.assumptions) q.assumptions = o.assumptions; if (o.exclusions) q.exclusions = o.exclusions; if (o.scope && !q.scope) q.scope = o.scope;
        log(s, `${lines.length} cost line${lines.length === 1 ? "" : "s"} added to the estimate`, qRefs(q), lines.some((l) => l.source === "AI draft") ? "ai" : "update");
      }),
      editQuote: (id, p) => { const q = find(get().quotations, id); if (!editable(q) || !get().allowed("editQuotes")) return false; set((s) => { const x = find(s.quotations, id)!; const { pricing, ...rest } = p; Object.assign(x, rest); if (pricing) Object.assign(x.pricing, pricing); }); return true; },
      submitQuote: (id) => set((s) => { const q = find(s.quotations, id); if (!q || !editable(q)) return; q.status = "Awaiting approval"; log(s, "Quotation submitted for internal approval", qRefs(q), "status"); notify(s, { title: "Quotation awaiting approval", body: `${q.ref}: ${q.title}`, href: `/quotations/${id}`, roles: ["director"] }, "quotations"); }),
      approveQuote: (id) => { if (!get().allowed("approveQuotes")) return false; set((s) => { const q = find(s.quotations, id); if (!q || q.status !== "Awaiting approval") return; q.status = "Approved"; q.approvedAt = now(); q.approvedById = s.session.userId; log(s, "Quotation approved", qRefs(q), "status"); notify(s, { title: "Quotation approved", body: `${q.ref} is ready to send`, href: `/quotations/${id}`, roles: ["qs", "admin", "director"] }, "quotations"); }); return true; },
      returnQuote: (id, note) => { if (!get().allowed("approveQuotes")) return false; set((s) => { const q = find(s.quotations, id); if (!q || q.status !== "Awaiting approval") return; q.status = "Draft"; log(s, `Quotation returned for changes: ${note}`, qRefs(q), "status"); }); return true; },
      reviseQuote: (id, note) => set((s) => { const q = find(s.quotations, id); if (!q || editable(q) || q.projectId || !allow(s, "editQuotes")) return; q.revisions.unshift({ rev: q.revision, at: now(), byId: s.session.userId, note, lines: JSON.parse(JSON.stringify(q.lines)), pricing: { ...q.pricing }, total: quoteTotals(q).total }); q.revision += 1; q.status = "Draft"; q.approvedAt = q.approvedById = q.sentAt = q.decidedAt = q.decisionNote = undefined; q.validUntil = addDays(s.settings.pricing.validityDays); log(s, `Revision ${q.revision} started: ${note}`, qRefs(q)); }),
      sendQuote: (id) => set((s) => { const q = find(s.quotations, id); if (!q || q.status !== "Approved") return; q.status = "Sent"; q.sentAt = now(); setEnquiry(s, q.enquiryId, "Quoted", "Follow up on the quotation"); message(s, "out", { channel: "Email", party: { type: "customer", id: q.customerId }, subject: `Quotation ${q.ref}: ${q.title}`, body: `Please find our quotation ${q.ref} for ${q.title}. It is valid until ${q.validUntil}. Please contact us with any questions about the scope or programme.`, refs: qRefs(q) }); log(s, "Quotation sent to the customer (simulated)", qRefs(q), "simulated"); }),
      decideQuote: (id, accept, note) => set((s) => {
        const q = find(s.quotations, id); if (!q || q.status !== "Sent") return;
        q.status = accept ? "Accepted" : "Rejected"; q.decidedAt = now(); q.decisionNote = note;
        message(s, "in", { channel: "Email", party: { type: "customer", id: q.customerId }, subject: `Re: Quotation ${q.ref}`, body: accept ? "Thank you. We accept the quotation. Please confirm the start date and send the deposit invoice." : (note ?? "Thank you for the quotation. We will not be going ahead at this stage."), refs: qRefs(q) });
        setEnquiry(s, q.enquiryId, accept ? "Won" : "Lost", accept ? "Create the project" : "Closed");
        log(s, `Customer ${accept ? "accepted" : "rejected"} the quotation (simulated)`, qRefs(q), "simulated", "system");
        notify(s, { title: `Quotation ${accept ? "accepted" : "rejected"}`, body: `${q.ref}: ${q.title}`, href: `/quotations/${id}`, roles: ["director", "qs", "pm", "admin"] }, "quotations");
      }),
      convertQuote: (id, managerId, start, weeks) => {
        const q0 = find(get().quotations, id); if (!q0 || q0.status !== "Accepted" || q0.projectId) return q0?.projectId ?? null;
        const pid = uid("prj");
        set((s) => {
          const q = find(s.quotations, id)!; const t = quoteTotals(q); const days = weeks * 7; const st = new Date(start);
          const p: Project = {
            id: pid, ref: nextRef(s, "PRJ"), name: q.title, customerId: q.customerId, quotationId: id, managerId, teamIds: ["emp-eng", "emp-proc"], status: "Planning", startDate: start, endDate: addDays(days, st), town: q.town, address: q.address, value: t.net, scope: q.scope,
            budget: [...Object.entries(t.sections).filter(([, a]) => a > 0).map(([category, amount]) => ({ category, amount })), { category: "Overheads", amount: t.overhead }, { category: "Contingency", amount: t.contingency }],
            expenses: [], claims: [], materials: q.lines.filter((l) => l.section === "Materials" && l.qty > 0).map((l) => ({ materialId: l.materialId, description: l.description, unit: l.unit, qty: l.qty, unitCost: l.unitCost })), progress: 0, reports: [],
            milestones: ([["Site establishment", 0.08], ["Setting out and excavation", 0.25], ["Main works", 0.65], ["Finishing and testing", 0.9], ["Handover", 1]] as const).map(([title, w]) => ({ id: uid("mil"), title, due: addDays(Math.round(days * w), st), done: false })),
          };
          s.projects.unshift(p); q.projectId = pid;
          for (const src of s.sourcing) if (src.enquiryId && src.enquiryId === q.enquiryId) src.projectId = pid;
          for (const d of s.documents) if (d.refs.some((r) => (r.type === "quotation" && r.id === id) || (q.visitId && r.id === q.visitId))) d.refs.push({ type: "project", id: pid });
          ([["Confirm start date and site access with the customer", managerId, 2, "High"], ["Raise material procurement request", "emp-proc", 3, "High"], ["Issue deposit invoice", "emp-admin", 2, "High"], ["Prepare health and safety file", "emp-eng", 7, "Medium"]] as const).forEach(([title, a, d, priority]) => s.tasks.unshift({ id: uid("tsk"), title, type: "Task", assigneeId: a, due: addDays(d), status: "To do", priority, notes: "", refs: ref("project", pid), createdAt: now() }));
          log(s, `Project ${p.ref} created from quotation ${q.ref}`, [...ref("project", pid), ...qRefs(q)], "create");
          notify(s, { title: "New project created", body: `${p.ref}: ${p.name}`, href: `/projects/${pid}`, roles: ["director", "pm", "procurement", "engineer"] }, "projects");
        });
        return pid;
      },

      // ── Material sourcing
      createSourcing: (i) => {
        const id = i.id ?? uid("src");
        set((s) => {
          const r: SourcingRequest = { text: "", address: "", quality: "As per catalogue specification", conditions: [], interpretedBy: "Entered by employee", unmatched: [], ...i, id, ref: nextRef(s, "SRC"), status: "Offers compared", selections: [], createdAt: now(), createdById: s.session.userId };
          s.sourcing.unshift(r); log(s, `Sourcing request ${r.ref} created: ${r.title}`, [...ref("sourcing", id), ...ref("enquiry", r.enquiryId), ...ref("project", r.projectId), ...ref("quotation", r.quotationId)], "create");
        });
        return id;
      },
      choosePlan: (id, planKey) => set((s) => { const r = find(s.sourcing, id); if (!r) return; const base = get(), r0 = find(base.sourcing, id)!; const p = planByKey(buildPlans(base, r0.lines, compareOffers(base, r0.lines, r0.town, r0.requiredDate), r0.town), planKey); if (!p || p.key === "lowest-unit") return; r.selections = p.selections; r.planKey = planKey; r.status = "Supplier selected"; log(s, `Purchasing option selected: ${p.name}`, [...ref("sourcing", id), ...p.selections.flatMap((x) => ref("supplier", x.supplierId))], "status"); }),
      chooseOffer: (id, lineId, offerId) => set((s) => {
        const r = find(s.sourcing, id); if (!r) return;
        const base = get(), rows = compareOffers(base, find(base.sourcing, id)!.lines, r.town, r.requiredDate);
        const row = rows.find((x) => x.line.id === lineId && x.offer.id === offerId); if (!row) return;
        // Re-price every chosen line together so shared loads stay consolidated.
        const kept = r.selections.filter((x) => x.lineId !== lineId).map((x) => ({ row: rows.find((y) => y.line.id === x.lineId && y.offer.id === x.offerId), qty: x.qty })).filter((x) => x.row) as { row: (typeof rows)[number]; qty: number }[];
        r.selections = pricePlan(base, [...kept, { row, qty: Math.min(row.line.qty, row.offer.stock) }], r.town).selections; r.planKey = "custom"; r.status = "Supplier selected";
        log(s, `${row.supplier.name} selected for ${row.material.name}`, [...ref("sourcing", id), ...ref("supplier", row.supplier.id)], "status");
      }),
      clearSelection: (id) => set((s) => { const r = find(s.sourcing, id); if (r) { r.selections = []; r.planKey = undefined; r.status = "Offers compared"; } }),
      setRecommendation: (id, rec) => set((s) => { const r = find(s.sourcing, id); if (!r) return; r.recommendation = rec; log(s, "AI purchasing recommendation prepared", ref("sourcing", id), "ai", "ai"); }),
      applySourcingToQuote: (sid, qid) => {
        const r = find(get().sourcing, sid), q = find(get().quotations, qid); if (!r || !editable(q) || !get().allowed("editQuotes")) return 0;
        let n = 0;
        set((s) => {
          const quote = find(s.quotations, qid)!; const src = find(s.sourcing, sid)!;
          for (const l of src.lines) {
            const sel = src.selections.filter((x) => x.lineId === l.id); if (!sel.length) continue;
            const qty = sel.reduce((a, x) => a + x.qty, 0), unitCost = landedUnit(sel), sup = [...new Set(sel.map((x) => find(s.suppliers, x.supplierId)?.name))].join(" + ");
            const target = quote.lines.find((x) => x.materialId === l.materialId);
            const basis = `Landed cost from ${sup} (${src.ref})`;
            if (target) { if (target.source !== "Supplier offer") target.previousCost = target.unitCost; Object.assign(target, { unitCost, source: "Supplier offer", supplierId: sel[0].supplierId, offerId: sel[0].offerId, basis, verify: false }); if (!target.qty) target.qty = qty; }
            else quote.lines.push({ id: uid("ln"), section: "Materials", description: l.description, materialId: l.materialId, unit: l.unit, qty, unitCost, discountPct: 0, source: "Supplier offer", supplierId: sel[0].supplierId, offerId: sel[0].offerId, basis, previousCost: find(s.materials, l.materialId)?.price });
            n++;
          }
          src.quotationId = qid; log(s, `Supplier costs from ${src.ref} applied to ${n} estimate line${n === 1 ? "" : "s"}`, [...qRefs(quote), ...ref("sourcing", sid)]);
        });
        return n;
      },
      createRFQ: (i) => { const id = i.id ?? uid("rfq"); set((s) => { const x: RFQ = { ...i, id, ref: nextRef(s, "RFQ"), status: "Draft", createdAt: now() }; s.rfqs.unshift(x); log(s, `Request for quotation ${x.ref} prepared`, [...ref("rfq", id), ...ref("sourcing", i.sourcingId)], "create"); }); return id; },
      sendRFQ: (id) => set((s) => { const x = find(s.rfqs, id); if (!x || x.status !== "Draft") return; x.status = "Sent"; x.sentAt = now(); const r = find(s.sourcing, x.sourcingId); if (r && ["Draft", "Offers compared"].includes(r.status)) r.status = "RFQ sent"; for (const sup of x.supplierIds) message(s, "out", { channel: "Email", party: { type: "supplier", id: sup }, subject: `Request for quotation ${x.ref}`, body: x.message, refs: [...ref("sourcing", x.sourcingId), ...ref("supplier", sup)] }); log(s, `${x.ref} sent to ${x.supplierIds.length} suppliers (simulated)`, [...ref("sourcing", x.sourcingId), ...x.supplierIds.flatMap((y) => ref("supplier", y))], "simulated"); }),
      simulateResponse: (rfqId, supplierId) => set((s) => {
        const x = find(s.rfqs, rfqId), sup = find(s.suppliers, supplierId); if (!x || !sup || x.status === "Draft" || s.supplierQuotes.some((q) => q.rfqId === rfqId && q.supplierId === supplierId)) return;
        // Repeatable variation per supplier and request, so a rehearsed demonstration gives the same prices.
        const r = rng([...x.ref + supplierId].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7));
        const tons = x.lines.reduce((a, l) => a + (l.qty * (find(s.materials, l.materialId)?.massKg ?? 0)) / 1000, 0);
        const lead = r.int(1, 7), validUntil = addDays(r.int(14, 30));
        const lines = x.lines.flatMap((l) => {
          const m = find(s.materials, l.materialId); if (!m || !sup.categories.includes(m.category)) return [];
          const old = s.offers.find((o) => o.supplierId === supplierId && o.materialId === l.materialId);
          const price = cents((old?.price ?? m.price) * (0.93 + r.next() * 0.09)); const available = r.chance(0.8) ? Math.ceil(l.qty * (1 + r.next())) : Math.floor(l.qty * 0.6);
          if (old) Object.assign(old, { price, stock: available, leadDays: lead, validUntil, updatedAt: now(), source: "Supplier quotation", history: [...old.history, { at: now(), price }] });
          else s.offers.push({ id: uid("ofr"), supplierId, materialId: m.id, price, stock: available, leadDays: lead, validUntil, updatedAt: now(), spec: m.spec, grade: m.grade, docs: "Pending", source: "Supplier quotation", history: [{ at: now(), price }] });
          return [{ materialId: m.id, description: m.name, unit: m.unit, qty: l.qty, price, available }];
        });
        const party = { type: "supplier" as const, id: supplierId }, refs = [...ref("sourcing", x.sourcingId), ...ref("supplier", supplierId)];
        if (!lines.length) { message(s, "in", { channel: "Email", party, subject: `Re: ${x.ref}`, body: "Thank you for the request. We do not supply these materials and cannot quote.", refs }); return; }
        const qid = uid("sq"), qref = nextRef(s, "SQ"), delivery = deliveryCost(sup, x.town, tons).cost;
        s.supplierQuotes.unshift({ id: qid, ref: qref, supplierId, rfqId, sourcingId: x.sourcingId, receivedAt: now(), validUntil, delivery, leadDays: lead, terms: sup.terms, lines, status: "Awaiting review" });
        x.status = "Responses received"; const sr = find(s.sourcing, x.sourcingId); if (sr && !["Supplier selected", "Procurement created"].includes(sr.status)) sr.status = "Responses received";
        const body = `Thank you for ${x.ref}. Our quotation ${qref}:\n${lines.map((l) => `- ${l.description}: R ${l.price.toFixed(2)} per ${l.unit}, ${l.available} available`).join("\n")}\nDelivery: R ${delivery.toFixed(2)}. Lead time: ${lead} days. Valid until ${validUntil}. Terms: ${sup.terms}.`;
        message(s, "in", { channel: "Email", party, subject: `Quotation ${qref}`, body, refs });
        s.documents.unshift({ id: uid("doc"), name: `${qref} ${sup.name}.pdf`, category: "Supplier quotation", mime: "application/pdf", size: body.length * 8, at: now(), byId: "emp-proc", refs, text: `SUPPLIER QUOTATION (SIMULATED)\n\nSupplier: ${sup.name}\n${body}`, stored: false, sample: true });
        log(s, `${sup.name} responded with quotation ${qref} (simulated)`, refs, "simulated", "system");
        notify(s, { title: "Supplier quotation received", body: `${sup.name}: ${qref}`, href: x.sourcingId ? `/sourcing/${x.sourcingId}` : `/suppliers/${supplierId}`, roles: ["director", "procurement", "qs"] }, "procurement");
      }),
      decideSupplierQuote: (id, accept) => set((s) => { const q = find(s.supplierQuotes, id); if (!q) return; q.status = accept ? "Accepted" : "Declined"; log(s, `Supplier quotation ${q.ref} ${accept ? "accepted" : "declined"}`, [...ref("supplier", q.supplierId), ...ref("sourcing", q.sourcingId)], "status"); }),

      // ── Suppliers and catalogue
      saveSupplier: (i, id) => { const sid = id ?? uid("sup"); set((s) => { const old = find(s.suppliers, id); if (old) { Object.assign(old, i); log(s, "Supplier details updated", ref("supplier", sid)); } else { s.suppliers.unshift({ contact: "", email: "", phone: "", town: "Pretoria", categories: [], areas: ["Gauteng"], terms: "30 days from statement", preferred: false, delivery: { baseFee: 1000, perKm: 28, truckTonnes: 15 }, qualityDocs: [{ name: "Product conformity certificate", status: "Pending" }], ...i, id: sid, archived: false, notes: [], performance: [], createdAt: now() }); log(s, `Supplier created: ${i.name}`, ref("supplier", sid), "create"); } }); return sid; },
      saveMaterial: (i, id) => {
        const mid = id ?? uid("mat");
        set((s) => {
          const old = find(s.materials, id);
          if (old) { const changed = i.price !== undefined && i.price !== old.price; if (changed) { old.history.push({ at: now(), price: i.price! }); log(s, `Default price changed from R ${old.price.toFixed(2)} to R ${i.price!.toFixed(2)}. Applies to new estimates only.`, ref("material", mid)); } else log(s, "Catalogue item updated", ref("material", mid)); Object.assign(old, i, { updatedAt: now() }); }
          else { s.materials.unshift({ sku: `BM-NEW-${String(s.materials.length + 1).padStart(3, "0")}`, category: "General construction supplies", unit: "each", spec: "", price: 0, massKg: 0, notes: "", ...i, grade: i.grade || mid, id: mid, updatedAt: now(), history: [{ at: now(), price: i.price ?? 0 }], archived: false }); log(s, `Catalogue item created: ${i.name}`, ref("material", mid), "create"); }
        });
        return mid;
      },
      importMaterials: (rows) => { let created = 0, updated = 0; for (const r of rows) { const old = get().materials.find((m) => r.sku && m.sku.toLowerCase() === r.sku.toLowerCase()); get().saveMaterial(r, old?.id); if (old) updated++; else created++; } return { created, updated }; },
      saveOffer: (i) => set((s) => { const m = find(s.materials, i.materialId)!; const old = s.offers.find((o) => (i.id ? o.id === i.id : o.supplierId === i.supplierId && o.materialId === i.materialId)); if (old) { if (i.price !== old.price) old.history.push({ at: now(), price: i.price }); Object.assign(old, i, { id: old.id, updatedAt: now() }); } else s.offers.push({ stock: 100, leadDays: 3, validUntil: addDays(30), spec: m.spec, grade: m.grade, docs: "Pending", ...i, id: uid("ofr"), updatedAt: now(), source: "Catalogue", history: [{ at: now(), price: i.price }] }); log(s, `Supplier price saved for ${m.name}`, [...ref("supplier", i.supplierId), ...ref("material", i.materialId)]); }),

      // ── Procurement
      createProcurement: (i) => { const id = uid("pr"); set((s) => { const p: ProcurementRequest = { ...i, id, ref: nextRef(s, "PR"), status: i.lines.every((l) => l.supplierId) ? "Supplier selected" : "Requirement identified", lines: i.lines.map((l) => ({ ...l, id: uid("pl") })), delivery: i.delivery ?? [], requestedById: s.session.userId, createdAt: now(), history: [] }; if (!i.delivery) priceProc(s, p); historyLine(s, p, "Material requirement identified"); s.procurement.unshift(p); log(s, `Procurement request ${p.ref} created`, [...pRefs(p), ...ref("sourcing", i.sourcingId), ...ref("quotation", i.quotationId)], "create"); }); return id; },
      procurementFromSourcing: (sid, projectId) => {
        const s0 = get(), r = find(s0.sourcing, sid)!; const pid = projectId ?? r.projectId; const q = s0.quotations.find((x) => x.id === r.quotationId || (r.enquiryId && x.enquiryId === r.enquiryId));
        const lines = r.selections.map((x) => { const l = r.lines.find((y) => y.id === x.lineId)!; return { materialId: x.materialId, description: l.description, unit: l.unit, qty: x.qty, estUnitCost: q?.lines.find((y) => y.materialId === x.materialId)?.previousCost ?? find(s0.materials, x.materialId)!.price, supplierId: x.supplierId, offerId: x.offerId, unitPrice: x.unitPrice }; });
        const id = s0.createProcurement({ title: r.title, lines, projectId: pid, quotationId: q?.id, sourcingId: sid, requiredDate: r.requiredDate ?? addDays(14), town: r.town });
        set((s) => { find(s.sourcing, sid)!.status = "Procurement created"; }); return id;
      },
      procurementFromProject: (projectId) => {
        const s0 = get(), p = find(s0.projects, projectId)!, q = find(s0.quotations, p.quotationId);
        const src = s0.sourcing.find((r) => r.selections.length && (r.projectId === projectId || (q && r.quotationId === q.id)) && r.status !== "Procurement created");
        const ordered = (mid?: ID) => s0.procurement.filter((x) => x.projectId === projectId && x.status !== "Rejected").flatMap((x) => x.lines).filter((l) => l.materialId === mid).reduce((a, l) => a + l.qty, 0);
        const lines: Omit<ProcLine, "id">[] = [];
        for (const m of p.materials) {
          const left = cents(m.qty - ordered(m.materialId)); if (left <= 0) continue;
          const sels = src?.selections.filter((x) => x.materialId === m.materialId) ?? [];
          let rest = left;
          for (const x of sels) { const qty = Math.min(rest, x.qty); if (qty > 0) lines.push({ materialId: m.materialId, description: m.description, unit: m.unit, qty, estUnitCost: m.unitCost, supplierId: x.supplierId, offerId: x.offerId, unitPrice: x.unitPrice }); rest = cents(rest - qty); }
          if (rest > 0) lines.push({ materialId: m.materialId, description: m.description, unit: m.unit, qty: rest, estUnitCost: m.unitCost });
        }
        if (!lines.length) return "";
        const id = s0.createProcurement({ title: `Materials for ${p.name}`, lines, projectId, quotationId: p.quotationId, sourcingId: src?.id, requiredDate: p.startDate > today() ? p.startDate : addDays(10), town: p.town });
        if (src) set((s) => { find(s.sourcing, src.id)!.status = "Procurement created"; }); return id;
      },
      compareProcurement: (id) => set((s) => {
        const p = find(s.procurement, id); if (!p || !["Requirement identified", "Comparing suppliers", "Supplier selected"].includes(p.status)) return;
        const open = p.lines.filter((l) => !l.supplierId && l.materialId);
        const req: ReqLine[] = open.map((l) => ({ id: l.id, materialId: l.materialId!, description: l.description, spec: "", qty: l.qty, unit: l.unit }));
        const base = get(), rows = compareOffers(base, req, p.town); const best = buildPlans(base, req, rows, p.town).find((x) => x.key === "best-value");
        for (const l of open) { const sel = best?.selections.filter((x) => x.lineId === l.id) ?? []; sel.forEach((x, i) => { const v = { supplierId: x.supplierId, offerId: x.offerId, unitPrice: x.unitPrice, qty: x.qty }; if (i === 0) Object.assign(l, v); else p.lines.push({ ...l, ...v, id: uid("pl") }); }); }
        priceProc(s, p); p.status = p.lines.every((l) => l.supplierId) ? "Supplier selected" : "Comparing suppliers"; historyLine(s, p, "Supplier comparison completed; lowest suitable landed cost selected"); log(s, `Suppliers compared for ${p.ref}`, pRefs(p), "status");
      }),
      setProcLineOffer: (id, lineId, offerId) => set((s) => { const p = find(s.procurement, id), o = find(s.offers, offerId); const l = p?.lines.find((x) => x.id === lineId); if (!p || !o || !l || !["Requirement identified", "Comparing suppliers", "Supplier selected"].includes(p.status)) return; Object.assign(l, { supplierId: o.supplierId, offerId, unitPrice: o.price }); priceProc(s, p); p.status = p.lines.every((x) => x.supplierId) ? "Supplier selected" : "Comparing suppliers"; historyLine(s, p, `${find(s.suppliers, o.supplierId)?.name} selected for ${l.description}`); }),
      submitProcurement: (id) => set((s) => { const p = find(s.procurement, id); if (!p || p.status !== "Supplier selected") return; p.status = "Awaiting approval"; historyLine(s, p, "Purchase request submitted for approval"); log(s, `Purchase request ${p.ref} submitted for approval`, pRefs(p), "status"); notify(s, { title: "Purchase request awaiting approval", body: `${p.ref}: ${p.title}`, href: `/procurement/${id}`, roles: ["director"] }, "procurement"); }),
      decideProcurement: (id, ok, note) => { if (!get().allowed("approveProcurement")) return false; set((s) => { const p = find(s.procurement, id); if (!p || p.status !== "Awaiting approval") return; p.status = ok ? "Approved" : "Rejected"; if (ok) { p.approvedById = s.session.userId; p.approvedAt = now(); } historyLine(s, p, ok ? "Approved by management" : `Rejected: ${note ?? "no reason given"}`); log(s, `Purchase request ${p.ref} ${ok ? "approved" : "rejected"}`, pRefs(p), "status"); notify(s, { title: `Purchase request ${ok ? "approved" : "rejected"}`, body: p.ref, href: `/procurement/${id}`, roles: ["procurement", "director"] }, "procurement"); }); return true; },
      createOrders: (id) => {
        const made: ID[] = [];
        set((s) => {
          const p = find(s.procurement, id); if (!p || p.status !== "Approved") return;
          for (const sup of new Set(p.lines.map((l) => l.supplierId!))) {
            const o: PurchaseOrder = { id: uid("po"), ref: nextRef(s, "PO"), requestId: id, projectId: p.projectId, supplierId: sup, town: p.town, lines: p.lines.filter((l) => l.supplierId === sup).map((l) => ({ id: uid("ol"), materialId: l.materialId, description: l.description, unit: l.unit, qty: l.qty, unitPrice: l.unitPrice!, estUnitCost: l.estUnitCost, received: 0 })), delivery: p.delivery.find((d) => d.supplierId === sup)?.amount ?? 0, status: "Issued", issuedAt: now(), expectedDate: p.requiredDate, receipts: [] };
            s.orders.unshift(o); made.push(o.id); message(s, "out", { channel: "Email", party: { type: "supplier", id: sup }, subject: `Purchase order ${o.ref}`, body: `Please find purchase order ${o.ref} for delivery to ${p.town} by ${o.expectedDate}. Kindly confirm acceptance and the delivery date.`, refs: oRefs(o) }); log(s, `Purchase order ${o.ref} issued to ${find(s.suppliers, sup)?.name} (simulated)`, oRefs(o), "create");
          }
          p.status = "Ordered"; historyLine(s, p, `${made.length} purchase order${made.length === 1 ? "" : "s"} generated`);
        });
        return made;
      },
      confirmOrder: (id) => set((s) => { const o = find(s.orders, id); if (!o || o.status !== "Issued") return; o.status = "Confirmed"; o.confirmedAt = now(); message(s, "in", { channel: "Email", party: { type: "supplier", id: o.supplierId }, subject: `Re: Purchase order ${o.ref}`, body: `We confirm purchase order ${o.ref}. Please confirm the delivery date and site contact.`, refs: oRefs(o) }); log(s, `Supplier confirmed ${o.ref} (simulated)`, oRefs(o), "simulated", "system"); notify(s, { title: "Supplier confirmed order", body: o.ref, href: `/procurement/orders/${id}`, roles: ["procurement", "director"] }, "procurement"); }),
      scheduleDelivery: (id, date) => set((s) => { const o = find(s.orders, id); if (!o || ["Received", "Cancelled", "Issued"].includes(o.status)) return; o.expectedDate = date; if (o.status === "Confirmed") o.status = "Delivery scheduled"; log(s, `Delivery of ${o.ref} scheduled for ${date}`, oRefs(o), "status"); }),
      receiveGoods: (id, lines, note) => set((s) => {
        const o = find(s.orders, id); if (!o || ["Received", "Cancelled", "Issued"].includes(o.status)) return;
        const got = lines.map((r) => { const l = o.lines.find((x) => x.id === r.lineId)!; return { lineId: r.lineId, qty: Math.max(0, Math.min(r.qty, cents(l.qty - l.received))) }; }).filter((r) => r.qty > 0); if (!got.length) return;
        const before = o.lines.reduce((a, l) => a + l.received * l.unitPrice, 0), full = o.lines.reduce((a, l) => a + l.qty * l.unitPrice, 0);
        let goods = 0; for (const r of got) { const l = o.lines.find((x) => x.id === r.lineId)!; l.received = cents(l.received + r.qty); goods += cents(r.qty * l.unitPrice); }
        const done = o.lines.every((l) => l.received >= l.qty);
        // Delivery is recognised in proportion to the value received; the final receipt clears the remainder exactly.
        const share = (v: number) => cents((o.delivery * v) / (full || 1));
        const deliveryNow = done ? cents(o.delivery - share(before)) : cents(share(before + goods) - share(before));
        const grn = nextRef(s, "GRN"); o.receipts.push({ id: uid("grn"), ref: grn, at: now(), byId: s.session.userId, note, lines: got }); o.status = done ? "Received" : "Partially received";
        const p = find(s.projects, o.projectId); if (p) p.expenses.push({ id: uid("exp"), at: now(), category: "Materials", amount: cents(goods + deliveryNow), description: `${grn}: goods received on ${o.ref}`, poId: id });
        const sup = find(s.suppliers, o.supplierId); if (sup) { const month = today().slice(0, 7), onTime = Number(today() <= o.expectedDate); const m = sup.performance.find((x) => x.month === month); if (m) { m.deliveries += 1; m.onTime += onTime; } else sup.performance.push({ month, deliveries: 1, onTime }); }
        const pr = find(s.procurement, o.requestId); if (pr) { historyLine(s, pr, `${grn}: ${done ? "goods received in full" : "partial delivery recorded"} on ${o.ref}`); if (s.orders.filter((x) => x.requestId === pr.id && x.status !== "Cancelled").every((x) => x.status === "Received")) pr.status = "Completed"; }
        log(s, `${grn} recorded: ${done ? "delivery complete" : "partial delivery, balance outstanding"}`, oRefs(o), "status");
      }),
      cancelOrder: (id) => set((s) => { const o = find(s.orders, id); if (!o || o.receipts.length || o.status === "Cancelled") return; o.status = "Cancelled"; log(s, `Purchase order ${o.ref} cancelled`, oRefs(o), "status"); }),

      // ── Projects and tasks
      addExpense: (pid, e) => set((s) => { const p = find(s.projects, pid); if (!p) return; p.expenses.push({ id: uid("exp"), at: e.at ?? now(), category: e.category, amount: e.amount, description: e.description }); log(s, `Cost recorded: R ${e.amount.toFixed(2)} (${e.category})`, ref("project", pid)); }),
      addClaim: (pid, amount, description) => set((s) => { const p = find(s.projects, pid); if (!p) return; p.claims.push({ id: uid("clm"), at: now(), amount, description }); log(s, `Progress claim recorded: R ${amount.toFixed(2)}`, ref("project", pid)); }),
      addReport: (pid, text) => set((s) => { const p = find(s.projects, pid); if (!p) return; p.reports.unshift({ id: uid("rep"), at: now(), byId: s.session.userId, text }); log(s, "Site report added", ref("project", pid)); }),
      toggleMilestone: (pid, mid) => set((s) => { const m = find(s.projects, pid)?.milestones.find((x) => x.id === mid); if (!m) return; m.done = !m.done; log(s, `Milestone ${m.done ? "completed" : "reopened"}: ${m.title}`, ref("project", pid), "status"); }),
      addMilestone: (pid, title, due) => set((s) => { const p = find(s.projects, pid); if (!p) return; p.milestones.push({ id: uid("mil"), title, due, done: false }); p.milestones.sort((a, b) => a.due.localeCompare(b.due)); log(s, `Milestone added: ${title}`, ref("project", pid)); }),
      createTask: (t) => { const id = uid("tsk"); set((s) => { s.tasks.unshift({ type: "Task", status: "To do", priority: "Medium", notes: "", refs: [], ...t, id, createdAt: now() }); log(s, `Task created: ${t.title}`, [...ref("task", id), ...(t.refs ?? [])], "create"); const role = find(s.employees, t.assigneeId)?.role; notify(s, { title: "New task assigned", body: t.title, href: "/tasks", roles: role ? [role] : undefined }); }); return id; },
      setTaskStatus: (id, st) => set((s) => { const t = find(s.tasks, id); if (!t || t.status === st) return; t.status = st; t.completedAt = st === "Done" ? now() : undefined; log(s, `Task ${st === "Done" ? "completed" : `moved to ${st.toLowerCase()}`}: ${t.title}`, [...ref("task", id), ...t.refs], "status"); }),
      deleteTask: (id) => set((s) => { const t = find(s.tasks, id); s.tasks = s.tasks.filter((x) => x.id !== id); if (t) log(s, `Task deleted: ${t.title}`, t.refs); }),

      // ── Communications, calls, documents
      sendMessage: (m) => { let id = ""; set((s) => { id = message(s, "out", m); log(s, m.channel === "Internal note" ? "Internal note recorded" : `${m.channel} message sent (simulated): ${m.subject}`, [...(m.refs ?? []), ...(m.party.type === "internal" ? [] : ref(m.party.type, m.party.id))], "simulated"); }); return id; },
      receiveMessage: (m) => { let id = ""; set((s) => { id = message(s, "in", m); log(s, `${m.channel} message received (simulated): ${m.subject}`, [...(m.refs ?? []), ...(m.party.type === "internal" ? [] : ref(m.party.type, m.party.id))], "simulated", "system"); notify(s, { title: `New ${m.channel} message`, body: m.subject, href: `/communications?party=${m.party.id}` }); }); return id; },
      markThreadRead: (pid) => set((s) => { for (const c of s.communications) if (c.party.id === pid && !c.read) c.read = true; }),
      saveCall: (c) => { const id = uid("call"); set((s) => { s.calls.unshift({ ...c, id, at: now() }); log(s, `Call logged: ${c.callerName} (simulated)`, c.refs, "simulated", "ai"); }); return id; },
      addDocument: (d) => { const id = d.id ?? uid("doc"); set((s) => { s.documents.unshift({ ...d, id, at: now(), byId: s.session.userId }); log(s, `Document added: ${d.name}`, [...ref("document", id), ...d.refs], "create"); }); return id; },
      deleteDocument: (id) => set((s) => { const d = find(s.documents, id); s.documents = s.documents.filter((x) => x.id !== id); if (d) log(s, `Document deleted: ${d.name}`, d.refs); }),
      readNotification: (id) => set((s) => { const n = find(s.notifications, id); if (n) n.read = true; }),
      readAllNotifications: () => set((s) => { for (const n of s.notifications) if (!n.roles || n.roles.includes(s.session.role)) n.read = true; }),

      addChat: (k, m) => { const id = uid("msg"); set((s) => { s.chats[k].push({ ...m, id, at: now() }); if (s.chats[k].length > 60) s.chats[k].splice(0, s.chats[k].length - 60); }); return id; },
      clearChat: (k) => set((s) => void (s.chats[k] = [])),
      proposalCreated: (k, mid, i) => set((s) => { const p = s.chats[k].find((m) => m.id === mid)?.proposals?.[i]; if (p) p.created = true; }),
      setSettings: (fn) => set((s) => { if (allow(s, "admin")) fn(s.settings); }),
    })),
    {
      name: "bm-portal",
      version: 1,
      storage: safeStorage as never,
      partialize: (s) => Object.fromEntries(Object.entries(s).filter(([, v]) => typeof v !== "function")) as unknown as AppState,
      migrate: () => ({ ...buildSeed(new Date()), session, demo: demoOff }) as unknown as AppState,
    },
  ),
);
