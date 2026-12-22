import type { AppRole, Communication, CostLine, DataState, DocRecord, Employee, Enquiry, EnquiryStatus, EntityRef, ID, Material, Offer, Pricing, Project, ProcurementRequest, PurchaseOrder, Quotation, QuoteStatus, ReqLine, SiteVisit, Supplier, Task } from "@/lib/types";
import { rng, sum } from "@/lib/utils";
import { cents, quoteTotals } from "@/lib/engines/costing";
import { compareOffers, buildPlans, deliveryCost } from "@/lib/engines/sourcing";
import { CATALOGUE, FIXED_OFFERS, PREFIX, SUPPLIERS } from "./catalogue";
import { PAYMENT_TERMS, RATES, TOWNS } from "./reference";
import { defaultSettings } from "./settings";

export const PRIMARY = { customer: "cus-primary", enquiry: "enq-primary" } as const;

const EMP: [ID, string, string, AppRole, string][] = [
  ["emp-md", "Tebogo Maseko", "Managing Director", "director", "#2e1711"],
  ["emp-admin", "Karabo Lekota", "Office Administrator", "admin", "#8a5a2b"],
  ["emp-proc", "Zanele Mthembu", "Procurement Officer", "procurement", "#a3512b"],
  ["emp-qs", "Ruan Steyn", "Quantity Surveyor", "qs", "#2c6cb0"],
  ["emp-eng", "Naledi Phiri", "Civil Engineer", "engineer", "#008c74"],
  ["emp-pm", "Lwazi Dube", "Project Manager", "pm", "#6a4ce2"],
  ["emp-eng2", "Hennie Botha", "Site Engineer", "engineer", "#4c8a10"],
  ["emp-pm2", "Ayanda Nkosi", "Project Manager", "pm", "#b0486f"],
];

const CUST: [string, string, string, string][] = [
  ["Sibusiso Mahlangu", "Umlazi Square Developments", "Property developer", "Centurion"],
  ["Charlene Venter", "Waterkloof Heights Estate", "Property developer", "Pretoria"],
  ["Mpho Tladi", "Tladi Logistics Park", "Industrial", "Kempton Park"],
  ["Yusuf Cassim", "Cassim Family Trust", "Commercial", "Johannesburg"],
  ["Nosipho Gumede", "Gumede Civils", "Main contractor", "Midrand"],
  ["Andries Louw", "Louw Boerdery", "Agricultural", "Brits"],
  ["Refilwe Mashaba", "Mashaba Housing Projects", "Property developer", "Mamelodi"],
  ["Graham Peters", "Peters Industrial Coatings", "Industrial", "Boksburg"],
  ["Palesa Khoza", "Emfuleni Ward Works (demo)", "Municipality", "Vereeniging"],
  ["Dineo Setlhare", "Setlhare Retail Centres", "Commercial", "Soweto"],
  ["Wimpie Erasmus", "Erasmus Mining Services", "Mining", "Rustenburg"],
  ["Thulani Shabangu", "Shabangu Properties", "Residential", "Sandton"],
  ["Bianca Rossouw", "Rossouw Architects", "Commercial", "Pretoria"],
  ["Katlego Moloi", "Moloi Fuel Stations", "Commercial", "Hammanskraal"],
  ["Fatima Dawood", "Dawood Warehousing", "Industrial", "Germiston"],
  ["Jabulani Sibeko", "Sibeko Schools Programme (demo)", "Municipality", "Bronkhorstspruit"],
  ["Lindiwe Masondo", "Masondo Residence", "Residential", "Centurion"],
  ["Craig Hutchinson", "Hutchinson Bulk Terminals", "Industrial", "Emalahleni"],
  ["Tshepo Rakgadi", "Rakgadi Farms", "Agricultural", "Bela-Bela"],
  ["Ingrid Bekker", "Bekker Steel Fabricators", "Industrial", "Middelburg"],
  ["Vusi Hadebe", "Hadebe Plant and Civils", "Main contractor", "Krugersdorp"],
  ["Shireen Moodley", "Moodley Medical Suites", "Commercial", "Midrand"],
  ["Obakeng Seleka", "Seleka Platinum Contractors", "Mining", "Rustenburg"],
  ["Petra Janse", "Silver Oaks Lifestyle Estate", "Property developer", "Pretoria"],
  ["Lungile Nene", "Nene Student Housing", "Residential", "Johannesburg"],
  ["Mandla Vilakazi", "Vilakazi Cold Storage", "Industrial", "Kempton Park"],
];

type Tpl = { type: string; title: string; scope: string; mats: [string, number][]; rates: [string, number][] };
/** Bill-of-quantities templates. Quantities are for scale 1 and are multiplied per record. */
export const TEMPLATES: Record<string, Tpl> = {
  road: { type: "Road construction", title: "Internal access road", scope: "Box cut and prepare roadbed, import and compact G7 selected layer and G5 subbase, G2 base, prime and asphalt surfacing, with barrier kerbs and line drainage.", mats: [["agg-g7", 620], ["agg-g5", 540], ["agg-g2", 480], ["rod-prime", 1400], ["rod-asph", 165], ["drn-kerb", 420]], rates: [["lab-foreman", 24], ["lab-skilled", 40], ["lab-general", 180], ["lab-survey", 4], ["pl-exc20", 8], ["pl-grader", 10], ["pl-roller", 12], ["pl-water", 12], ["pl-tipper", 20], ["tr-lowbed", 4], ["sub-lab", 2], ["est-camp", 1], ["est-safety", 1]] },
  slab: { type: "Foundations and slabs", title: "Warehouse foundations and surface bed", scope: "Excavate strip and pad foundations, place reinforcement, pump and place 30 MPa concrete, cast surface bed on DPM with mesh reinforcement, power-float finish.", mats: [["rmx-30", 230], ["rmx-15", 24], ["reb-y12", 6.5], ["reb-y16", 4.2], ["reb-395", 96], ["ear-dpm", 9], ["agg-g5", 380], ["gen-ply", 34], ["gen-curing", 8]], rates: [["lab-foreman", 18], ["lab-skilled", 84], ["lab-general", 150], ["lab-survey", 3], ["pl-tlb", 9], ["pl-pump", 5], ["pl-roller", 4], ["tr-lowbed", 2], ["sub-lab", 2], ["est-camp", 1], ["est-safety", 1]] },
  storm: { type: "Stormwater drainage", title: "Stormwater drainage upgrade", scope: "Excavate trenches, lay 450 mm and 600 mm concrete pipes on selected bedding, construct manholes and catchpits, backfill and compact in layers, reinstate surfaces.", mats: [["pip-450", 72], ["pip-600", 58], ["snd-bed", 310], ["drn-man", 28], ["drn-cover", 9], ["drn-grid", 12], ["cem-425n", 140], ["agg-g5", 210]], rates: [["lab-foreman", 20], ["lab-skilled", 36], ["lab-general", 190], ["lab-survey", 3], ["pl-exc20", 14], ["pl-tlb", 10], ["pl-tipper", 12], ["tr-lowbed", 2], ["sub-elec", 1], ["sub-lab", 1], ["est-camp", 1], ["est-safety", 1]] },
  earth: { type: "Earthworks", title: "Bulk earthworks and platforms", scope: "Clear and grub, strip topsoil to stockpile, bulk cut to fill, import G7 and G5 layers, compact and trim platforms to level, with density testing.", mats: [["agg-g7", 1850], ["agg-g5", 920], ["ear-geo", 1600], ["agg-dump", 260]], rates: [["lab-foreman", 22], ["lab-semi", 44], ["lab-general", 88], ["lab-survey", 6], ["pl-exc20", 20], ["pl-grader", 14], ["pl-roller", 18], ["pl-water", 18], ["pl-tipper", 46], ["tr-lowbed", 6], ["sub-lab", 3], ["est-camp", 1], ["est-safety", 1]] },
  pump: { type: "Concrete pumping", title: "Suspended slab concrete pumping", scope: "Supply and pump 35 MPa pump-mix concrete to suspended slabs with a 36 m boom pump, place, vibrate, finish and cure.", mats: [["rmx-35", 165], ["reb-y12", 5.4], ["reb-y10", 2.2], ["gen-spacer", 14], ["gen-curing", 6]], rates: [["lab-foreman", 6], ["lab-skilled", 30], ["lab-general", 42], ["pl-pump", 4], ["sub-lab", 1], ["est-safety", 1]] },
  retain: { type: "Retaining structures", title: "Retaining wall and subsoil drainage", scope: "Excavate and cast foundation, construct interlocking block retaining wall with geogrid reinforcement, subsoil drainage and selected backfill.", mats: [["blk-ret", 3600], ["rmx-25", 34], ["reb-y12", 1.4], ["ear-grid", 780], ["ear-geo", 420], ["ear-subsoil", 160], ["cru-19", 120], ["agg-g7", 640]], rates: [["lab-foreman", 16], ["lab-skilled", 60], ["lab-general", 130], ["pl-exc20", 6], ["pl-tlb", 8], ["pl-roller", 5], ["tr-lowbed", 2], ["sub-lab", 1], ["est-camp", 1], ["est-safety", 1]] },
};

/** The brief's main scenario: a customer needing an access road, stormwater and a concrete platform. */
export const PRIMARY_REQUEST = "Find 500 bags of 42.5N cement, 30 tonnes of 19 mm crusher stone and 2,000 concrete blocks for a civil construction project in Midrand. Compare quality, availability, delivery costs and total purchasing costs.";

const TBASE = 8.0; // working-day start
const pad = (n: number, w = 3) => String(n).padStart(w, "0");

export function buildSeed(now: Date): DataState {
  const r = rng(20270);
  const settings = defaultSettings();
  const yr = now.getFullYear();
  const at = (days: number, h = TBASE + 1 + (r.next() * 7), m = 0) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, Math.floor(h), m || Math.floor(r.next() * 12) * 5).toISOString();
  /** Past timestamp that never lands in the future, even for "today" before office hours. */
  const past = (days: number) => new Date(Math.min(new Date(at(-days)).getTime(), now.getTime() - 15 * 60_000 - r.int(0, 90) * 60_000)).toISOString();
  const day = (days: number) => at(days, 12).slice(0, 10);
  let n = 0;
  const id = (p: string) => `${p}-s${(++n).toString(36)}`;
  const ref = (type: EntityRef["type"], rid: ID): EntityRef => ({ type, id: rid });

  const employees: Employee[] = EMP.map(([eid, name, title, role, avatarColor], i) => ({ id: eid, name, title, role, avatarColor, email: `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@blackmahogany.example`, phone: `+27 12 555 01${pad(i + 10, 2)}` }));

  // ── Catalogue
  const monthsBack = [180, 150, 120, 90, 60, 30];
  const counters: Record<string, number> = {};
  const catCount: Record<string, number> = {};
  const materials: Material[] = CATALOGUE.map((c) => {
    const k = PREFIX[c.category];
    catCount[k] = (catCount[k] ?? 0) + 1;
    let p = c.price * (0.9 + r.next() * 0.06);
    const history = monthsBack.map((d) => { p = p + (c.price - p) * (0.15 + r.next() * 0.35); return { at: past(d), price: cents(p) }; });
    const updatedAt = past(r.int(2, 26));
    return { id: c.id, sku: `BM-${k}-${pad(catCount[k])}`, name: c.name, category: c.category, unit: c.unit, spec: c.spec, grade: c.grade, price: c.price, massKg: c.massKg, updatedAt, history: [...history, { at: updatedAt, price: c.price }], notes: c.category === "Plant hire" ? "Wet rate. Confirm minimum hire period with the supplier." : "Fictional demonstration price, excluding VAT.", archived: false };
  });

  // ── Suppliers and offers
  const suppliers: Supplier[] = SUPPLIERS.map((s, i) => ({
    id: s.id, name: s.name, contact: s.contact, town: s.town, categories: s.cats, terms: PAYMENT_TERMS[s.terms], preferred: Boolean(s.preferred), archived: false,
    email: `sales@${s.name.toLowerCase().replace(/[^a-z]+/g, "")}.example`, phone: `+27 11 555 02${pad(i + 10, 2)}`, areas: [...new Set([TOWNS[s.town].province, "Gauteng", ...(i % 3 === 0 ? ["North West"] : i % 3 === 1 ? ["Mpumalanga"] : ["Limpopo"])])],
    qualityDocs: [{ name: "Product conformity certificate (demo)", status: s.reliability > 0.85 ? "Verified" : "Pending", expires: day(r.int(60, 320)) }, { name: "Quality management certificate (demo)", status: s.reliability > 0.9 ? "Verified" : r.chance(0.5) ? "Expired" : "Pending", expires: day(s.reliability > 0.9 ? r.int(40, 300) : -r.int(5, 60)) }, { name: "B-BBEE and tax clearance (demo)", status: r.chance(0.85) ? "Verified" : "Missing", expires: day(r.int(30, 300)) }],
    delivery: { baseFee: s.del[0], perKm: s.del[1], truckTonnes: s.del[2] },
    performance: Array.from({ length: 6 }, (_, m) => { const deliveries = r.int(4, 14); return { month: new Date(now.getFullYear(), now.getMonth() - 6 + m, 1).toISOString().slice(0, 7), deliveries, onTime: Math.min(deliveries, Math.round(deliveries * Math.min(1, s.reliability + (r.next() - 0.5) * 0.12))) }; }),
    notes: i % 4 === 0 ? [{ id: id("note"), at: past(20), byId: "emp-proc", text: "Confirm offloading arrangements when ordering; driver cannot offload without site labour." }] : [], createdAt: past(r.int(200, 900)),
  }));

  const offers: Offer[] = [];
  const mkHist = (price: number) => { let p = price * (0.88 + r.next() * 0.08); return monthsBack.map((d) => { p += (price - p) * (0.15 + r.next() * 0.4) + price * (r.next() - 0.5) * 0.015; return { at: past(d), price: cents(p) }; }); };
  for (const c of CATALOGUE)
    for (const s of SUPPLIERS) {
      const fixed = FIXED_OFFERS.find((f) => f[0] === s.id && f[1] === c.key);
      const featured = FIXED_OFFERS.some((f) => f[1] === c.key);
      const carries = s.cats.includes(c.category) && (!s.only || s.only.some((o) => c.key.startsWith(o)));
      if (!fixed && (featured || !carries)) continue;
      const price = fixed ? fixed[2] : cents(c.price * s.level * (0.98 + r.next() * 0.05));
      const updatedAt = past(r.int(1, 24));
      const bulk = { ton: 1, "m³": 1, each: 6, bag: 4, m: 3, "m²": 8, litre: 20 }[c.unit] ?? 0.4;
      offers.push({
        id: `ofr-${s.id.slice(4)}-${c.key}`, supplierId: s.id, materialId: `mat-${c.key}`, price, stock: fixed ? fixed[3] : c.category === "Plant hire" ? r.int(10, 60) : Math.round((r.int(200, 1600) * bulk) / 10) * 10,
        leadDays: fixed ? fixed[4] : r.int(1, s.reliability > 0.9 ? 4 : 8), validUntil: day(fixed ? 21 : r.int(6, 45)), updatedAt, grade: fixed?.[5] ?? c.grade, spec: fixed?.[6] ?? c.spec,
        docs: fixed ? fixed[7] : s.reliability > 0.9 || r.chance(0.7) ? "Verified" : "Pending", source: "Catalogue", history: [...mkHist(price), { at: updatedAt, price }],
      });
    }
  const src = { offers, suppliers, materials };

  // ── Customers
  const customers: DataState["customers"] = CUST.map(([name, company, type, town], i) => ({ id: `cus-${i + 1}`, name, company, type, town, email: `${name.split(" ")[0].toLowerCase()}@${company.toLowerCase().replace(/\(demo\)/, "").replace(/[^a-z]+/g, "")}.example`, phone: `+27 ${r.pick(["71", "72", "82", "83", "84"])} 555 0${pad(100 + i * 7)}`, address: `${r.int(3, 180)} ${r.pick(["Acacia", "Kingfisher", "Protea", "Quarry", "Station", "Industria", "Marula"])} ${r.pick(["Road", "Street", "Avenue"])}`, createdAt: past(r.int(60, 400)), assignedIds: [r.pick(["emp-admin", "emp-pm", "emp-pm2"])], notes: i % 5 === 0 ? [{ id: id("note"), at: past(12), byId: "emp-admin", text: "Prefers WhatsApp for site arrangements and email for quotations." }] : [], archived: false }));

  // ── Bills of quantities
  const lines = (key: string, scale: number): CostLine[] => {
    const t = TEMPLATES[key];
    const q = (x: number) => { const v = x * scale; return v >= 20 ? Math.round(v) : Math.max(0.5, Math.round(v * 10) / 10); };
    const out: CostLine[] = t.mats.map(([k, qty]) => {
      const m = materials.find((x) => x.id === `mat-${k}`)!;
      const whole = !["ton", "m³"].includes(m.unit);
      return { id: id("ln"), section: "Materials", description: m.name, materialId: m.id, unit: m.unit, qty: whole ? Math.max(1, Math.round(qty * scale)) : q(qty), unitCost: cents(m.price * 1.1), discountPct: 0, source: "Catalogue", basis: "Catalogue price plus 10% delivery allowance" };
    });
    for (const [k, qty] of t.rates) { const rt = RATES.find((x) => x.key === k)!; out.push({ id: id("ln"), section: rt.section, description: rt.description, unit: rt.unit, qty: rt.unit === "item" ? Math.max(1, Math.round(qty * Math.min(scale, 2))) : Math.max(1, Math.round(qty * scale)), unitCost: rt.cost, discountPct: 0, source: "Manual" }); }
    return out;
  };
  const pricing = (): Pricing => ({ overheadPct: 8, contingencyPct: 5, mode: "markup", markupPct: r.pick([14, 16, 18, 20]), marginPct: 15, discountPct: r.pick([0, 0, 0, 2]), vat: "standard", vatRate: 15 });

  const enquiries: Enquiry[] = [], visits: SiteVisit[] = [], quotations: Quotation[] = [], projects: Project[] = [], procurement: ProcurementRequest[] = [], orders: PurchaseOrder[] = [], tasks: Task[] = [], communications: Communication[] = [], documents: DocRecord[] = [], activities: DataState["activities"] = [];
  const cus = (i: number) => customers[i % customers.length];
  const log = (days: number, actorId: string, text: string, refs: EntityRef[], kind: DataState["activities"][number]["kind"] = "update") => activities.push({ id: id("act"), at: past(days), actorId, text, refs, kind });

  const addEnquiry = (ci: number, key: string, daysAgo: number, status: EnquiryStatus, extra: Partial<Enquiry> = {}): Enquiry => {
    const c = cus(ci), t = TEMPLATES[key];
    const e: Enquiry = {
      id: id("enq"), ref: "", customerId: c.id, source: r.pick(["Website", "Email", "WhatsApp", "Telephone", "Manual"]), projectType: t.type, title: `${t.title}, ${c.town}`, town: c.town, address: `${c.address}, ${c.town}`,
      description: `${c.company} requires: ${t.scope.charAt(0).toLowerCase()}${t.scope.slice(1)} Please advise on availability and the cost of a site visit.`,
      budget: r.chance(0.6) ? r.int(6, 60) * 50000 : undefined, timeframe: r.pick(["Start within 6 weeks", "First quarter 2027", "Mid 2027", undefined]), receivedAt: past(daysAgo), status, assignedId: r.pick(["emp-admin", "emp-qs", "emp-eng"]), priority: r.pick(["Low", "Medium", "Medium", "High"]),
      nextAction: { New: "Run AI enquiry analysis", "Under review": "Decide whether a site visit is needed", "Awaiting information": "Follow up with the customer for missing details", "Site visit scheduled": "Complete the site assessment", Estimating: "Complete the estimate", Quoted: "Follow up on the quotation", Won: "Project under way", Lost: "Closed" }[status], notes: [], archived: false, unread: status === "New", ...extra,
    };
    enquiries.push(e);
    log(daysAgo, "system", e.source === "Manual" ? `Enquiry recorded by staff: ${e.title}` : `Enquiry received by ${e.source === "WhatsApp" ? e.source : e.source.toLowerCase()}: ${e.title}`, [ref("enquiry", e.id), ref("customer", c.id)], "create");
    return e;
  };

  const emptyReport = { ground: "", access: "", services: "", risks: "", observations: "", recommendations: "" };
  const addVisit = (e: Enquiry, days: number, payment: SiteVisit["payment"], status: SiteVisit["status"], eng?: string): SiteVisit => {
    const done = status === "Completed";
    const v: SiteVisit = {
      id: id("vis"), ref: "", enquiryId: e.id, customerId: e.customerId, start: at(days, r.int(8, 14), 0), hours: 2, fee: settings.visits.fee, payment, customerConfirmed: payment !== "Not requested" && payment !== "Fee requested", status, engineerId: eng, address: e.address, town: e.town,
      checklist: settings.visits.checklist.map((label) => ({ label, done })), measurements: done ? [{ id: id("ms"), label: "Working length", value: String(r.int(60, 340)), unit: "m" }, { id: id("ms"), label: "Working width", value: String(r.int(5, 40)), unit: "m" }] : [], photos: done ? ["Site entrance", "Existing ground level", "Service crossing"].map((x) => ({ id: id("ph"), name: x })) : [],
      report: done ? { ground: "Silty sand to approximately 0.6 m over weathered shale. No groundwater seen on the day.", access: "Truck access from the main road. Turning space is limited at the entrance.", services: "Existing water connection near the boundary. Cable position to be confirmed with detection.", risks: "Traffic at the entrance and open excavations. Barricading and a flag person are required.", observations: "The site is partly cleared. Levels fall towards the lower boundary.", recommendations: "Confirm service positions and obtain a density test before final design.", submittedAt: past(Math.max(1, -days)) } : { ...emptyReport }, qsNotes: "", submittedToQs: done,
    };
    visits.push(v);
    return v;
  };

  const addQuote = (e: Enquiry, key: string, scale: number, daysAgo: number, status: QuoteStatus, decidedAgo?: number, visit?: SiteVisit): Quotation => {
    const decided = decidedAgo !== undefined && ["Accepted", "Rejected"].includes(status);
    const sentAgo = Math.max(1, daysAgo - 3);
    const q: Quotation = {
      id: id("quo"), ref: "", title: e.title, customerId: e.customerId, enquiryId: e.id, visitId: visit?.id, town: e.town, address: e.address, status, scope: TEMPLATES[key].scope,
      assumptions: "Quantities are based on the site assessment and are subject to remeasurement. Normal ground conditions are assumed.", exclusions: "Rock excavation, relocation of existing services, professional design fees and municipal approvals.", terms: settings.pricing.terms,
      lines: lines(key, scale), pricing: pricing(), missing: [], revision: 1, revisions: [], createdAt: past(daysAgo), preparedById: "emp-qs", validUntil: day(30 - daysAgo),
      ...(["Approved", "Sent", "Accepted", "Rejected", "Expired"].includes(status) ? { approvedAt: past(daysAgo - 1), approvedById: "emp-md" } : {}), ...(["Sent", "Accepted", "Rejected", "Expired"].includes(status) ? { sentAt: past(sentAgo) } : {}), ...(decided ? { decidedAt: past(decidedAgo!) } : {}),
      ...(status === "Rejected" ? { decisionNote: r.pick(["Customer appointed another contractor on price", "Customer postponed the project"]) } : {}),
    };
    quotations.push(q);
    log(daysAgo, "emp-qs", `Quotation prepared: ${q.title}`, [ref("quotation", q.id), ref("enquiry", e.id), ref("customer", e.customerId)], "create");
    if (decided) log(decidedAgo!, "system", `Customer ${status.toLowerCase()} the quotation (simulated)`, [ref("quotation", q.id), ref("customer", e.customerId)], "status");
    return q;
  };

  // ── Won work: accepted quotations and projects. [customer, template, scale, months ago started, duration days, progress, cost factor, manager, status]
  const WON: [number, string, number, number, number, number, number, string, Project["status"]][] = [
    [0, "road", 1.1, 170, 130, 100, 0.97, "emp-pm", "Completed"], [7, "slab", 0.9, 160, 95, 100, 1.05, "emp-pm2", "Completed"], [12, "pump", 1.2, 120, 45, 100, 0.94, "emp-pm", "Completed"],
    [1, "road", 1.7, 105, 150, 72, 0.98, "emp-pm", "In progress"], [2, "slab", 1.8, 96, 120, 80, 1.09, "emp-pm2", "In progress"], [8, "storm", 1.4, 78, 100, 68, 1.02, "emp-pm", "In progress"], [10, "earth", 1.3, 66, 90, 64, 0.95, "emp-pm2", "In progress"],
    [14, "slab", 1.1, 52, 80, 55, 1.01, "emp-pm", "In progress"], [23, "retain", 1.5, 44, 75, 46, 1.12, "emp-pm2", "In progress"], [5, "earth", 0.7, 36, 60, 48, 0.93, "emp-pm", "In progress"], [9, "pump", 1.6, 24, 40, 40, 0.99, "emp-pm2", "In progress"],
    [17, "road", 0.8, 14, 90, 12, 0.96, "emp-pm", "In progress"], [22, "storm", 0.9, -8, 85, 0, 1, "emp-pm2", "Planning"],
  ];
  const phases = [["Site establishment", 0.08], ["Setting out and excavation", 0.25], ["Main works", 0.6], ["Finishing and testing", 0.88], ["Handover", 1]] as const;
  for (const [ci, key, scale, startAgo, dur, progress, factor, pm, status] of WON) {
    const e = addEnquiry(ci, key, startAgo + 45, "Won");
    const v = addVisit(e, -(startAgo + 38), "Payment received", "Completed", r.pick(["emp-eng", "emp-eng2"]));
    const q = addQuote(e, key, scale, startAgo + 30, "Accepted", startAgo + 14, v);
    const t = quoteTotals(q);
    const pid = id("prj");
    q.projectId = pid;
    const f = status === "Completed" ? 1 : progress / 100;
    const budget = [...Object.entries(t.sections).filter(([, a]) => a > 0).map(([category, amount]) => ({ category, amount })), { category: "Overheads", amount: t.overhead }, { category: "Contingency", amount: t.contingency }];
    const p: Project = {
      id: pid, ref: "", name: q.title, customerId: q.customerId, quotationId: q.id, managerId: pm, teamIds: [pm === "emp-pm" ? "emp-eng" : "emp-eng2", "emp-proc"], status, startDate: day(-startAgo), endDate: day(-startAgo + dur), town: q.town, address: q.address, value: t.net, scope: q.scope, budget, expenses: [], claims: [],
      materials: q.lines.filter((l) => l.section === "Materials").map((l) => ({ materialId: l.materialId, description: l.description, unit: l.unit, qty: l.qty, unitCost: l.unitCost })), milestones: phases.map(([title, w]) => ({ id: id("mil"), title, due: day(Math.round(-startAgo + dur * w)), done: progress / 100 >= w })), reports: [], progress,
    };
    // Non-material costs in monthly postings; material costs come from purchase orders below.
    const elapsed = Math.min(startAgo, dur);
    const months = Math.max(1, Math.ceil(elapsed / 30));
    if (progress > 0)
      for (const b of budget.filter((x) => !["Materials", "Contingency"].includes(x.category)))
        for (let m = 0; m < months; m++) p.expenses.push({ id: id("exp"), at: past(Math.max(1, startAgo - Math.round((m + 0.8) * (elapsed / months)))), category: b.category, amount: cents((b.amount * f * factor) / months), description: `${b.category}: monthly cost posting ${m + 1}` });
    if (progress >= 10) for (let m = 0; m < months; m++) p.claims.push({ id: id("clm"), at: past(Math.max(1, startAgo - Math.round((m + 1) * (elapsed / months)) + 1)), amount: cents((t.net * f) / months), description: `Progress claim ${m + 1}` });
    if (progress > 0) p.reports.push({ id: id("rep"), at: past(r.int(1, 9)), byId: p.teamIds[0], text: r.pick(["Layerworks progressing to programme. Density results within specification.", "Concrete pour completed. Curing in progress and cubes sent for testing.", "Rain delay of one day. Dewatering completed and work resumed.", "Trench excavation advanced. Deliveries arrived in the morning and were checked in."]) });
    projects.push(p);
    log(startAgo + 10, "emp-md", `Project created from the accepted quotation: ${p.name}`, [ref("project", pid), ref("quotation", q.id), ref("customer", q.customerId)], "create");

    // Procurement: one request per project, with orders split by the supplier the engine selects.
    if (progress > 0) {
      const req: ReqLine[] = p.materials.map((m, i) => ({ id: `r${i}`, materialId: m.materialId!, description: m.description, spec: "", qty: m.qty, unit: m.unit }));
      const rid = id("pr");
      const plan = req.map((l) => { const rows = compareOffers(src, [l], q.town).filter((x) => x.meetsSpec).sort((a, b) => a.landed - b.landed); return { l, o: rows[Math.min(rows.length - 1, r.chance(0.75) ? 0 : 1)] }; });
      const bySup = new Map<string, typeof plan>();
      plan.forEach((x) => bySup.set(x.o.supplier.id, [...(bySup.get(x.o.supplier.id) ?? []), x]));
      const deliv = [...bySup].map(([supplierId, xs]) => ({ supplierId, amount: deliveryCost(xs[0].o.supplier, q.town, sum(xs, (x) => (x.l.qty * x.o.material.massKg) / 1000)).cost }));
      procurement.push({ id: rid, ref: "", title: `Main materials for ${p.name}`, projectId: pid, quotationId: q.id, status: status === "Completed" || progress > 78 ? "Completed" : "Ordered", lines: plan.map(({ l, o }) => ({ id: id("pl"), materialId: l.materialId, description: l.description, unit: l.unit, qty: l.qty, estUnitCost: p.materials.find((m) => m.materialId === l.materialId)!.unitCost, supplierId: o.supplier.id, offerId: o.offer.id, unitPrice: o.offer.price })), delivery: deliv, requiredDate: day(-startAgo + 14), town: q.town, requestedById: "emp-proc", approvedById: "emp-md", approvedAt: past(startAgo + 4), createdAt: past(startAgo + 8), history: [{ at: past(startAgo + 8), text: "Purchase request created", byId: "emp-proc" }, { at: past(startAgo + 4), text: "Approved by management", byId: "emp-md" }] });
      let k = 0;
      for (const [supplierId, xs] of bySup) {
        k++;
        const share = k / bySup.size;
        const rec = status === "Completed" || share <= progress / 100 + 0.12 ? 1 : share <= progress / 100 + 0.4 ? 0.5 : 0;
        const oid = id("po");
        const issued = startAgo + 2 - Math.round(share * 6);
        const dueIn = rec === 1 ? -Math.max(1, issued - 8) : rec === 0.5 ? r.int(-4, 5) : r.int(-3, 12);
        const po: PurchaseOrder = { id: oid, ref: "", requestId: rid, projectId: pid, supplierId, town: q.town, lines: xs.map(({ l, o }) => { const whole = !["ton", "m³"].includes(l.unit); const got = l.qty * rec; return { id: id("ol"), materialId: l.materialId, description: l.description, unit: l.unit, qty: l.qty, unitPrice: cents(o.offer.price * (rec === 1 ? factor : 1)), estUnitCost: p.materials.find((m) => m.materialId === l.materialId)!.unitCost, received: whole ? Math.round(got) : Math.round(got * 10) / 10 }; }), delivery: deliv.find((d) => d.supplierId === supplierId)!.amount, status: rec === 1 ? "Received" : rec ? "Partially received" : "Delivery scheduled", issuedAt: past(Math.max(2, issued)), confirmedAt: past(Math.max(1, issued - 1)), expectedDate: day(dueIn), receipts: [] };
        if (rec) {
          const when = past(Math.max(1, rec === 1 ? issued - 9 : r.int(1, 5)));
          po.receipts.push({ id: id("grn"), ref: `GRN-${yr}-${pad(orders.length + 1)}`, at: when, byId: p.teamIds[0], note: rec === 1 ? "Received in good order" : "Partial delivery; balance to follow", lines: po.lines.map((l) => ({ lineId: l.id, qty: l.received })) });
          const amount = cents(sum(po.lines, (l) => l.received * l.unitPrice) + po.delivery * rec);
          p.expenses.push({ id: id("exp"), at: when, category: "Materials", amount, description: `Goods received: ${xs.map((x) => x.l.description).slice(0, 2).join(", ")}`, poId: oid });
        }
        orders.push(po);
      }
    }
  }

  // ── Lost and pending quotations
  ([[3, "retain", 1.0, 140, "Rejected", 118], [6, "storm", 0.6, 110, "Rejected", 90], [18, "earth", 0.5, 84, "Rejected", 66], [19, "slab", 1.3, 62, "Rejected", 40], [11, "pump", 0.6, 70, "Expired", undefined]] as const).forEach(([ci, key, sc, ago, st, dec]) => { const e = addEnquiry(ci, key, ago + 14, "Lost"); addQuote(e, key, sc, ago, st, dec, addVisit(e, -(ago + 7), "Payment received", "Completed", "emp-eng2")); });
  ([[4, "storm", 1.1, 16, "Sent"], [21, "slab", 0.8, 12, "Sent"], [15, "road", 1.2, 9, "Sent"], [13, "slab", 0.7, 5, "Approved"], [20, "earth", 0.9, 4, "Awaiting approval"], [24, "retain", 0.8, 3, "Awaiting approval"]] as const).forEach(([ci, key, sc, ago, st]) => { const e = addEnquiry(ci, key, ago + 20, st === "Sent" ? "Quoted" : "Estimating"); addQuote(e, key, sc, ago, st, undefined, addVisit(e, -(ago + 9), "Payment received", "Completed", "emp-eng")); });
  ([[25, "slab", 1.2, 2, "Draft"], [16, "retain", 0.4, 1, "Draft"]] as const).forEach(([ci, key, sc, ago, st]) => { const e = addEnquiry(ci, key, ago + 14, "Estimating"); addQuote(e, key, sc, ago, st, undefined, addVisit(e, -(ago + 6), "Payment received", "Completed", "emp-eng")); });

  // ── Open enquiries and upcoming visits
  const open: [number, string, number, EnquiryStatus][] = [[1, "storm", 1, "New"], [12, "pump", 0, "New"], [5, "retain", 2, "New"], [19, "earth", 3, "New"], [3, "slab", 5, "Under review"], [24, "road", 6, "Under review"], [8, "road", 7, "Awaiting information"], [11, "retain", 9, "Awaiting information"], [18, "slab", 11, "Awaiting information"]];
  open.forEach(([ci, key, ago, st]) => addEnquiry(ci, key, ago, st));
  ([[0, "pump", 8, 2, "Payment received", "Approved", "emp-eng"], [2, "storm", 10, 4, "Customer confirmed payment", "Scheduled", undefined], [6, "earth", 7, 6, "Fee requested", "Scheduled", undefined], [14, "road", 6, 8, "Not requested", "Scheduled", undefined], [21, "retain", 9, 1, "Payment received", "Approved", "emp-eng2"]] as const).forEach(([ci, key, ago, inDays, pay, st, eng]) => addVisit(addEnquiry(ci, key, ago, "Site visit scheduled"), inDays, pay, st, eng));

  // ── Procurement in earlier stages
  const active = projects.filter((p) => p.status !== "Completed");
  const extra: [number, string, number, ProcurementRequest["status"], number][] = [[0, "drn-kerb", 180, "Awaiting approval", 6], [1, "reb-395", 40, "Awaiting approval", 5], [2, "drn-cover", 6, "Supplier selected", 9], [3, "ear-geo", 900, "Comparing suppliers", 10], [5, "ear-grid", 300, "Requirement identified", 14], [8, "agg-g5", 260, "Approved", 7]];
  for (const [pi, key, qty, status, inDays] of extra) {
    const p = active[pi % active.length];
    const m = materials.find((x) => x.id === `mat-${key}`)!;
    const l: ReqLine = { id: "x", materialId: m.id, description: m.name, spec: m.spec, qty, unit: m.unit };
    const best = compareOffers(src, [l], p.town).filter((x) => x.meetsSpec)[0];
    const picked = !["Requirement identified", "Comparing suppliers"].includes(status);
    procurement.push({ id: id("pr"), ref: "", title: `${m.name} for ${p.name}`, projectId: p.id, quotationId: p.quotationId, status, lines: [{ id: id("pl"), materialId: m.id, description: m.name, unit: m.unit, qty, estUnitCost: m.price, ...(picked ? { supplierId: best.supplier.id, offerId: best.offer.id, unitPrice: best.offer.price } : {}) }], delivery: picked ? [{ supplierId: best.supplier.id, amount: best.delivery }] : [], requiredDate: day(inDays), town: p.town, requestedById: "emp-proc", createdAt: past(r.int(1, 4)), history: [{ at: past(3), text: "Material requirement identified", byId: p.managerId }], ...(status === "Approved" ? { approvedById: "emp-md", approvedAt: past(1) } : {}) });
  }

  // ── Sourcing requests, RFQs and supplier quotations
  const sourcing: DataState["sourcing"] = [], rfqs: DataState["rfqs"] = [], supplierQuotes: DataState["supplierQuotes"] = [];
  const mkSource = (title: string, town: string, items: [string, number][], ago: number, status: DataState["sourcing"][number]["status"], projectId?: ID) => {
    const ls: ReqLine[] = items.map(([k, qty], i) => { const m = materials.find((x) => x.id === `mat-${k}`)!; return { id: `rl-${ago}-${i}`, materialId: m.id, description: m.name, spec: m.spec, qty, unit: m.unit }; });
    const rows = compareOffers(src, ls, town);
    const best = buildPlans(src, ls, rows, town)[0];
    const s = { id: id("src"), ref: "", title, text: `Source ${items.map(([k, q]) => `${q} × ${materials.find((x) => x.id === `mat-${k}`)!.name}`).join(", ")} delivered to ${town}.`, town, address: "", quality: "As per catalogue specification", conditions: [], lines: ls, status, selections: ["Supplier selected", "Procurement created"].includes(status) ? best.selections : [], planKey: ["Supplier selected", "Procurement created"].includes(status) ? best.key : undefined, interpretedBy: "Entered by employee", createdAt: past(ago), createdById: "emp-proc", unmatched: [], projectId, requiredDate: day(14) };
    sourcing.push(s);
    log(ago, "emp-proc", `Sourcing request created: ${title}`, [ref("sourcing", s.id), ...(projectId ? [ref("project", projectId)] : [])], "create");
    return s;
  };
  mkSource("Kerbing and channel for access road", active[0].town, [["drn-kerb", 420], ["drn-chan", 90], ["cem-425n", 60]], 21, "Procurement created", active[0].id);
  mkSource("Foundation reinforcement", active[1].town, [["reb-y12", 8], ["reb-y16", 5], ["reb-wire", 3]], 15, "Supplier selected", active[1].id);
  const withRfq = mkSource("Stormwater pipes and manholes", active[2].town, [["pip-450", 60], ["pip-600", 40], ["drn-man", 18]], 6, "Responses received", active[2].id);
  mkSource("Layerworks gravel, second phase", active[3].town, [["agg-g5", 480], ["agg-g7", 600]], 3, "Offers compared", active[3].id);
  const sent = mkSource("Retaining wall blocks and drainage", active[5].town, [["blk-ret", 1400], ["ear-subsoil", 90]], 2, "RFQ sent", active[5].id);
  const mkRfq = (s: typeof withRfq, sup: string[], status: "Sent" | "Responses received", ago: number) => { const x = { id: id("rfq"), ref: "", sourcingId: s.id, supplierIds: sup, lines: s.lines, message: `Good day\n\nPlease quote on the following materials for delivery to ${s.town}:\n${s.lines.map((l) => `- ${l.qty} ${l.unit} ${l.description} (${l.spec})`).join("\n")}\n\nState unit prices excluding VAT, availability, lead time, delivery cost and validity.\n\nKind regards\nZanele Mthembu\nBlack Mahogany Construction`, status, sentAt: past(ago), createdAt: past(ago), dueDate: day(4), town: s.town }; rfqs.push(x); return x; };
  const rf = mkRfq(withRfq, ["sup-flowline", "sup-aquatrench"], "Responses received", 5);
  mkRfq(sent, ["sup-ubuntu", "sup-letlhabile", "sup-rooiklip"], "Sent", 1);
  for (const sup of rf.supplierIds) { const s = suppliers.find((x) => x.id === sup)!; const ton = sum(rf.lines, (l) => (l.qty * materials.find((m) => m.id === l.materialId)!.massKg) / 1000); supplierQuotes.push({ id: id("sq"), ref: "", supplierId: sup, rfqId: rf.id, sourcingId: rf.sourcingId, receivedAt: past(2), validUntil: day(21), delivery: deliveryCost(s, rf.town, ton).cost, leadDays: r.int(3, 7), terms: s.terms, lines: rf.lines.map((l) => { const o = offers.find((x) => x.supplierId === sup && x.materialId === l.materialId)!; return { materialId: l.materialId, description: l.description, unit: l.unit, qty: l.qty, price: cents(o.price * 0.97), available: l.qty }; }), status: "Awaiting review" }); }
  // Earlier supplier quotations for history.
  suppliers.slice(0, 12).forEach((s, i) => { const o = offers.find((x) => x.supplierId === s.id)!; const m = materials.find((x) => x.id === o.materialId)!; supplierQuotes.push({ id: id("sq"), ref: "", supplierId: s.id, receivedAt: past(40 + i * 6), validUntil: day(-10 - i), delivery: deliveryCost(s, "Pretoria", 12).cost, leadDays: o.leadDays, terms: s.terms, lines: [{ materialId: m.id, description: m.name, unit: m.unit, qty: 100, price: o.history[4].price, available: 100 }], status: i % 3 ? "Accepted" : "Declined" }); });

  // ── Tasks
  const task = (title: string, type: Task["type"], assigneeId: ID, inDays: number, priority: Task["priority"], refs: EntityRef[] = [], status: Task["status"] = "To do", notes = "") => tasks.push({ id: id("tsk"), title, type, assigneeId, due: day(inDays), status, priority, notes, refs, createdAt: past(r.int(1, 9)), ...(status === "Done" ? { completedAt: past(1) } : {}) });
  const pRef = (i: number) => [ref("project", active[i % active.length].id)];
  task("Confirm kerb delivery times with site", "Supplier follow-up", "emp-proc", -1, "High", pRef(0));
  task("Follow up outstanding manhole covers", "Supplier follow-up", "emp-proc", 1, "Medium", pRef(2));
  task("Request updated cement price list", "Supplier follow-up", "emp-proc", 3, "Medium", [ref("supplier", "sup-ubuntu")], "In progress");
  task("Weekly operations meeting", "Internal meeting", "emp-md", 1, "Medium", [], "To do", "Review projects over budget and overdue deliveries.");
  task("Estimating review meeting", "Internal meeting", "emp-qs", 2, "Medium");
  task("Finalise draft estimate for review", "Quotation deadline", "emp-qs", 0, "High", [ref("quotation", quotations.find((q) => q.status === "Draft")!.id)], "In progress");
  task("Quotation validity expiring: call customer", "Quotation deadline", "emp-admin", 4, "Medium", [ref("quotation", quotations.find((q) => q.status === "Sent")!.id)]);
  task("Review purchase requests awaiting approval", "Procurement approval", "emp-md", 0, "High", [ref("procurement", procurement.find((p) => p.status === "Awaiting approval")!.id)]);
  task("Submit density test results", "Task", "emp-eng2", -2, "High", pRef(3));
  task("Update health and safety file", "Task", "emp-admin", -3, "Medium", pRef(1));
  task("Issue progress claim", "Task", "emp-admin", 2, "High", pRef(1), "In progress");
  task("Resolve access restriction with property manager", "Task", "emp-pm", 1, "Urgent", pRef(4), "Blocked");
  task("Concrete cube results: 28 day", "Task", "emp-eng", 6, "Medium", pRef(1));
  task("Prepare as-built drawings", "Task", "emp-eng", 9, "Low", pRef(2));
  active.slice(0, 9).forEach((p, i) => { task(["Set out next section", "Book concrete pump", "Inspect layerworks", "Update site programme", "Toolbox talk and attendance register"][i % 5], "Task", i % 2 ? p.managerId : p.teamIds[0], r.int(1, 12), r.pick(["Low", "Medium", "High"]), pRef(i)); task(["Clear and grub", "Establish site camp", "Verify benchmarks"][i % 3], "Task", p.teamIds[0], -r.int(5, 20), "Medium", pRef(i), p.progress > 20 ? "Done" : "In progress"); });

  // ── Communications
  const com = (channel: Communication["channel"], direction: "in" | "out", ago: number, party: Communication["party"], subject: string, body: string, refs: EntityRef[], read = true) => communications.push({ id: id("com"), channel, direction, at: past(ago), party, subject, body, refs, read });
  enquiries.filter((e) => e.source !== "Manual").forEach((e) => { const ago = Math.round((now.getTime() - new Date(e.receivedAt).getTime()) / 864e5); if (ago > 60) return; const ch = e.source === "WhatsApp" ? "WhatsApp" : e.source === "Telephone" ? "Telephone" : "Email"; com(ch, "in", ago, { type: "customer", id: e.customerId }, `Enquiry: ${e.title}`, e.description, [ref("enquiry", e.id)], !e.unread); if (e.status !== "New") com(ch === "Telephone" ? "Email" : ch, "out", Math.max(0, ago - 1), { type: "customer", id: e.customerId }, `Re: ${e.title}`, "Thank you for your enquiry. Our team is reviewing the details and will confirm the next step, including the site visit fee.", [ref("enquiry", e.id)]); });
  quotations.filter((q) => q.sentAt && q.status === "Sent").forEach((q) => com("Email", "out", 6, { type: "customer", id: q.customerId }, `Quotation: ${q.title}`, "Please find our quotation attached. We are available to discuss the scope or programme.", [ref("quotation", q.id)]));
  com("WhatsApp", "in", 1, { type: "customer", id: active[1].customerId }, "Project update request", "Good morning. Could you confirm when the next slab pour is planned?", pRef(1), false);
  com("Email", "in", 1, { type: "supplier", id: "sup-flowline" }, "Quotation: stormwater pipes and manholes", "Our quotation is attached. Prices are held for 21 days and we can deliver in two loads.", [ref("sourcing", withRfq.id), ref("supplier", "sup-flowline")], false);
  com("Email", "out", 1, { type: "supplier", id: "sup-letlhabile" }, "Request for quotation: retaining wall blocks", rfqs[1].message, [ref("sourcing", sent.id)]);
  com("Telephone", "in", 2, { type: "supplier", id: "sup-magalies" }, "Call: gravel delivery timing", "Supplier called to confirm two loads for tomorrow before 10:00.", [...pRef(3), ref("supplier", "sup-magalies")]);
  com("Internal note", "out", 2, { type: "internal", id: "emp-md" }, "Material price increases", "Steel prices moved again this month. Please re-check open estimates before they go to customers.", []);

  // ── Primary scenario customer (the enquiry itself arrives during the demonstration)
  customers.unshift({ id: PRIMARY.customer, name: "Nomvula Dlamini", company: "Kgosi Ridge Estates", type: "Property developer", town: "Midrand", email: "nomvula@kgosiridge.example", phone: "+27 82 555 0147", address: "Plot 41, Summit Road", createdAt: past(1), assignedIds: ["emp-admin"], notes: [], archived: false });

  // ── References, in date order
  const number = <T extends { ref: string }>(list: T[], prefix: string, start: number, date: (t: T) => string) => { [...list].sort((a, b) => date(a).localeCompare(date(b))).forEach((x, i) => { x.ref = `${prefix}-${yr}-${pad(start + i)}`; }); counters[prefix] = start + list.length; };
  number(enquiries, "ENQ", 101, (e) => e.receivedAt); number(visits, "SV", 41, (v) => v.start); number(quotations, "Q", 201, (q) => q.createdAt); number(projects, "PRJ", 21, (p) => p.startDate);
  number(procurement, "PR", 61, (p) => p.createdAt); number(orders, "PO", 301, (o) => o.issuedAt); number(sourcing, "SRC", 31, (s) => s.createdAt); number(rfqs, "RFQ", 21, (x) => x.createdAt); number(supplierQuotes, "SQ", 81, (x) => x.receivedAt);
  counters.GRN = orders.length + 1;

  // ── Sample documents
  const doc = (name: string, category: DocRecord["category"], text: string, refs: EntityRef[], ago: number, byId = "emp-admin") => documents.push({ id: id("doc"), name, category, mime: "application/pdf", size: text.length * 6 + 1800, at: past(ago), byId, refs, text, stored: false, sample: true });
  const sqText = (x: DataState["supplierQuotes"][number]) => { const s = suppliers.find((y) => y.id === x.supplierId)!; return `SUPPLIER QUOTATION (FICTIONAL DEMONSTRATION DOCUMENT)\n\nSupplier: ${s.name}\nQuotation number: ${x.ref}\nContact: ${s.contact}, ${s.email}\nTo: Black Mahogany Construction\nValid until: ${x.validUntil}\n\nItems (excluding VAT)\n${x.lines.map((l) => `${l.description} | quantity ${l.qty} ${l.unit} | unit price R ${l.price.toFixed(2)} | line total R ${cents(l.qty * l.price).toFixed(2)}`).join("\n")}\n\nDelivery: R ${x.delivery.toFixed(2)}\nLead time: ${x.leadDays} working days\nPayment terms: ${x.terms}\nNote: test certificates are supplied on request.`; };
  supplierQuotes.slice(0, 6).forEach((x) => doc(`${x.ref} ${suppliers.find((s) => s.id === x.supplierId)!.name}.pdf`, "Supplier quotation", sqText(x), [ref("supplier", x.supplierId), ...(x.sourcingId ? [ref("sourcing", x.sourcingId)] : [])], 2, "emp-proc"));
  active.slice(0, 4).forEach((p) => { const q = quotations.find((x) => x.id === p.quotationId)!; doc(`${p.ref} Bill of quantities.pdf`, "Bill of quantities", `BILL OF QUANTITIES (FICTIONAL)\n\nProject: ${p.name}\n\n${q.lines.map((l, i) => `${i + 1}. ${l.section}: ${l.description} | ${l.qty} ${l.unit}`).join("\n")}`, [ref("project", p.id), ref("quotation", q.id)], 30, "emp-qs"); });
  visits.filter((v) => v.status === "Completed").slice(-4).forEach((v) => doc(`${v.ref} Site assessment.pdf`, "Site assessment report", `SITE ASSESSMENT REPORT (FICTIONAL)\n\nReference: ${v.ref}\nSite: ${v.address}\n\nGround conditions: ${v.report.ground}\nAccess: ${v.report.access}\nServices: ${v.report.services}\nRisks: ${v.report.risks}\nObservations: ${v.report.observations}\nRecommendations: ${v.report.recommendations}`, [ref("visit", v.id), ref("customer", v.customerId)], 8, v.engineerId));
  doc("Concrete works specification.pdf", "Material specification", "CONCRETE WORKS SPECIFICATION (FICTIONAL)\n\n1. Structural concrete shall be 30 MPa at 28 days with 19 mm stone.\n2. Blinding shall be 15 MPa, minimum 50 mm thick.\n3. Reinforcement shall comply with SANS 920. Cover shall be 40 mm unless shown otherwise.\n4. Cement shall be CEM II 42.5N. 32.5N cement shall not be used in structural concrete.\n5. One set of cubes shall be taken for every 30 m³ placed.\n6. Curing shall continue for at least seven days.\n\nThe slab area and final thickness are to be confirmed on drawing.", [], 25, "emp-eng");
  doc("Stormwater project specification.pdf", "Project document", "PROJECT SPECIFICATION (FICTIONAL)\n\nScope: 175 m of 450 mm diameter 75D concrete pipe and 140 m of 600 mm diameter 100D concrete pipe, nine manholes and twelve catchpits.\nBedding: Class B, selected granular material.\nBackfill: compacted in 150 mm layers to 93% Mod AASHTO.\nCompletion period: 14 weeks.\nThe traffic accommodation plan and the position of the existing fibre route are outstanding.", pRef(2), 40, "emp-eng");
  doc("Monthly operations report.pdf", "Internal report", "INTERNAL OPERATIONS REPORT (FICTIONAL)\n\nMaterial deliveries, approvals and overdue tasks are reviewed weekly. Two projects need attention on material cost. Follow up the outstanding deliveries and confirm revised dates.", [], 7, "emp-admin");

  // ── Past calls
  const calls: DataState["calls"] = [{ id: id("call"), scenario: "update", callerName: "Mpho Tladi", phone: "+27 72 555 0114", at: past(3), durationSec: 96, transcript: [{ speaker: "AI", text: "Good day, Black Mahogany Construction. How may I help you?" }, { speaker: "Caller", text: "I would like an update on our warehouse slab." }, { speaker: "AI", text: "Thank you. I will ask the project manager to call you with an update this afternoon." }], captured: [{ label: "Caller", value: "Mpho Tladi" }, { label: "Request", value: "Project update" }], summary: "Existing customer asked for a progress update on the warehouse slab.", nextAction: "Project manager to call back", escalation: "Passed to project manager", outcome: "Task created", refs: [ref("customer", "cus-3")] }];

  const lateTasks = tasks.filter((t) => t.status !== "Done" && t.due < day(0)).length;
  const notifications: DataState["notifications"] = [
    { id: id("ntf"), at: past(0), title: "Purchase requests awaiting approval", body: `${procurement.filter((p) => p.status === "Awaiting approval").length} requests need a decision`, href: "/procurement?status=Awaiting%20approval", read: false, roles: ["director", "procurement"] },
    { id: id("ntf"), at: past(1), title: "Supplier quotations received", body: "Flowline and Aquatrench responded to the pipe request", href: `/sourcing/${withRfq.id}`, read: false, roles: ["director", "procurement", "qs"] },
    { id: id("ntf"), at: past(1), title: "Quotations awaiting approval", body: `${quotations.filter((q) => q.status === "Awaiting approval").length} estimates are ready for review`, href: "/quotations?status=Awaiting%20approval", read: false, roles: ["director", "qs"] },
    { id: id("ntf"), at: past(2), title: "Overdue tasks", body: `${lateTasks} tasks have passed their due date`, href: "/tasks?view=overdue", read: true },
  ];
  activities.sort((a, b) => b.at.localeCompare(a.at));
  communications.sort((a, b) => b.at.localeCompare(a.at));
  return { employees, customers, enquiries, suppliers, materials, offers, sourcing, rfqs, supplierQuotes, visits, quotations, procurement, orders, projects, tasks, communications, calls, documents, activities, notifications, chats: { sourcing: [], estimating: [], procurement: [], business: [], admin: [] }, settings, counters, seededAt: now.toISOString() };
}
