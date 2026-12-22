import type { DataState, Material, Offer, ReqLine, Selection, Supplier } from "@/lib/types";
import { distanceKm } from "@/lib/data/reference";
import { cents } from "./costing";

type Src = Pick<DataState, "offers" | "suppliers" | "materials">;

/** Delivery = truck trips × (base fee + distance × rate per km). */
export function deliveryCost(s: Supplier, town: string, tonnes: number) {
  const km = distanceKm(s.town, town);
  const trips = Math.max(1, Math.ceil(Math.round((tonnes / s.delivery.truckTonnes) * 1000) / 1000));
  return { km, trips, cost: cents(trips * (s.delivery.baseFee + km * s.delivery.perKm)) };
}

export interface OfferRow {
  key: string; line: ReqLine; offer: Offer; supplier: Supplier; material: Material;
  subtotal: number; delivery: number; landed: number; landedUnit: number; km: number; trips: number;
  meetsSpec: boolean; enoughStock: boolean; onTime: boolean; expired: boolean; eligible: boolean; issues: string[]; tags: string[];
}

export const today = () => new Date().toISOString().slice(0, 10);
export const daysUntil = (d?: string) => (d ? Math.ceil((new Date(d.slice(0, 10)).getTime() - new Date(today()).getTime()) / 864e5) : Infinity);

export function compareOffers(s: Src, lines: ReqLine[], town: string, requiredDate?: string): OfferRow[] {
  const maxDays = daysUntil(requiredDate);
  const rows: OfferRow[] = [];
  for (const line of lines) {
    const material = s.materials.find((m) => m.id === line.materialId);
    if (!material) continue;
    const mine: OfferRow[] = [];
    for (const offer of s.offers.filter((o) => o.materialId === line.materialId)) {
      const supplier = s.suppliers.find((x) => x.id === offer.supplierId);
      if (!supplier || supplier.archived) continue;
      const d = deliveryCost(supplier, town, (line.qty * material.massKg) / 1000);
      const subtotal = cents(line.qty * offer.price);
      const landed = cents(subtotal + d.cost);
      const meetsSpec = offer.grade === material.grade;
      const enoughStock = offer.stock >= line.qty;
      const onTime = offer.leadDays <= maxDays;
      const expired = daysUntil(offer.validUntil) < 0;
      const issues: string[] = [];
      if (!meetsSpec) issues.push(`Offered specification (${offer.spec}) does not meet ${material.spec}`);
      if (!enoughStock) issues.push(`Only ${offer.stock.toLocaleString("en-US")} of ${line.qty.toLocaleString("en-US")} ${line.unit} available`);
      if (!onTime) issues.push(`${offer.leadDays} day lead time misses the required date`);
      if (expired) issues.push("Offer has expired");
      if (offer.docs !== "Verified") issues.push(`Quality documentation ${offer.docs.toLowerCase()}`);
      mine.push({ key: `${line.id}|${offer.id}`, line, offer, supplier, material, subtotal, delivery: d.cost, landed, landedUnit: line.qty ? cents(landed / line.qty) : 0, km: d.km, trips: d.trips, meetsSpec, enoughStock, onTime, expired, eligible: meetsSpec && enoughStock && onTime && !expired, issues, tags: [] });
    }
    const tag = (pool: OfferRow[], f: (r: OfferRow) => number, label: string) => {
      if (pool.length) pool.reduce((a, r) => (f(r) < f(a) ? r : a)).tags.push(label);
    };
    tag(mine, (r) => r.offer.price, "Lowest unit price");
    const ok = mine.filter((r) => r.eligible);
    tag(ok, (r) => r.landed, "Lowest landed cost");
    tag(ok, (r) => r.offer.leadDays * 1e9 + r.landed, "Fastest suitable");
    rows.push(...mine.sort((a, b) => Number(b.eligible) - Number(a.eligible) || a.landed - b.landed));
  }
  return rows;
}

export interface Plan {
  key: string; name: string; description: string; selections: Selection[]; materials: number; delivery: number; total: number; leadDays: number; suppliers: string[]; complete: boolean; issues: string[];
}

interface Alloc { row: OfferRow; qty: number }

/** Price a set of allocations. Loads from one supplier are consolidated into shared truck trips. */
export function pricePlan(s: Src, allocs: Alloc[], town: string) {
  const bySup = new Map<string, number>();
  for (const a of allocs) bySup.set(a.row.supplier.id, (bySup.get(a.row.supplier.id) ?? 0) + (a.qty * a.row.material.massKg) / 1000);
  const del = new Map<string, number>();
  for (const [id, t] of bySup) del.set(id, deliveryCost(s.suppliers.find((x) => x.id === id)!, town, t).cost);
  const materials = cents(allocs.reduce((a, x) => a + cents(x.qty * x.row.offer.price), 0));
  const delivery = cents([...del.values()].reduce((a, b) => a + b, 0));
  // Allocate each supplier's delivery across its lines by mass; the last line takes the remainder.
  const selections: Selection[] = [];
  for (const [id, cost] of del) {
    const mine = allocs.filter((a) => a.row.supplier.id === id);
    const t = bySup.get(id)!;
    let left = cost;
    mine.forEach((a, i) => {
      const share = i === mine.length - 1 ? cents(left) : cents(t ? (cost * ((a.qty * a.row.material.massKg) / 1000)) / t : cost / mine.length);
      left -= share;
      selections.push({ lineId: a.row.line.id, offerId: a.row.offer.id, supplierId: id, materialId: a.row.material.id, qty: a.qty, unitPrice: a.row.offer.price, delivery: share, leadDays: a.row.offer.leadDays });
    });
  }
  return { selections, materials, delivery, total: cents(materials + delivery), leadDays: Math.max(0, ...allocs.map((a) => a.row.offer.leadDays)) };
}

/** Options for one line: every suitable single offer, plus two-supplier splits that cover a shortfall. */
function optionsFor(rows: OfferRow[], qty: number): Alloc[][] {
  const usable = rows.filter((r) => r.meetsSpec && r.onTime && !r.expired && r.offer.stock > 0);
  const out: Alloc[][] = usable.filter((r) => r.enoughStock).map((r) => [{ row: r, qty }]);
  for (const a of usable.filter((r) => !r.enoughStock))
    for (const b of usable) if (a !== b && a.offer.stock + b.offer.stock >= qty) out.push([{ row: a, qty: a.offer.stock }, { row: b, qty: qty - a.offer.stock }]);
  return out;
}

export function buildPlans(s: Src, lines: ReqLine[], rows: OfferRow[], town: string): Plan[] {
  const active = lines.filter((l) => l.qty > 0 && rows.some((r) => r.line.id === l.id));
  if (!active.length) return [];
  const opts = active.map((l) => optionsFor(rows.filter((r) => r.line.id === l.id), l.qty));
  const missing = active.filter((_, i) => !opts[i].length);
  const feasible = opts.filter((o) => o.length);
  const plans: Plan[] = [];
  const add = (key: string, name: string, description: string, allocs: Alloc[], issues: string[] = []) => {
    const p = pricePlan(s, allocs, town);
    const names = [...new Set(allocs.map((a) => a.row.supplier.name))];
    plans.push({ key, name, description, ...p, suppliers: names, complete: !missing.length && !issues.length, issues: [...missing.map((l) => `No suitable offer for ${l.description}`), ...issues] });
  };

  if (feasible.length) {
    const cost = (pick: number[]) => pricePlan(s, feasible.flatMap((o, i) => o[pick[i]]), town).total;
    const combos = feasible.reduce((a, o) => a * o.length, 1);
    let best = feasible.map(() => 0);
    if (combos <= 20000) {
      let bestCost = Infinity;
      const pick = feasible.map(() => 0);
      for (let n = 0; n < combos; n++) {
        let r = n;
        for (let i = 0; i < feasible.length; i++) { pick[i] = r % feasible[i].length; r = Math.floor(r / feasible[i].length); }
        const c = cost(pick);
        if (c < bestCost) { bestCost = c; best = [...pick]; }
      }
    } else {
      // Large baskets: coordinate descent from the cheapest option for each line.
      best = feasible.map((o) => o.reduce((bi, x, i) => (pricePlan(s, x, town).total < pricePlan(s, o[bi], town).total ? i : bi), 0));
      for (let improved = true, guard = 0; improved && guard < 12; guard++) {
        improved = false;
        for (let i = 0; i < feasible.length; i++)
          for (let j = 0; j < feasible[i].length; j++) {
            const t = [...best]; t[i] = j;
            if (cost(t) < cost(best) - 0.004) { best = t; improved = true; }
          }
      }
    }
    add("best-value", "Lowest total landed cost", "Best combination of suitable suppliers after consolidated delivery.", feasible.flatMap((o, i) => o[best[i]]));

    const fast = feasible.map((o) => o.reduce((a, x) => { const lead = (y: Alloc[]) => Math.max(...y.map((z) => z.row.offer.leadDays)); return lead(x) < lead(a) || (lead(x) === lead(a) && pricePlan(s, x, town).total < pricePlan(s, a, town).total) ? x : a; }));
    add("fastest", "Fastest delivery", "Shortest lead time from suppliers that meet the specification.", fast.flat());

    const singles = s.suppliers.map((sup) => feasible.map((o) => o.find((x) => x.length === 1 && x[0].row.supplier.id === sup.id))).filter((x) => x.every(Boolean)) as Alloc[][][];
    if (singles.length && active.length > 1) {
      const one = singles.reduce((a, x) => (pricePlan(s, x.flat(), town).total < pricePlan(s, a.flat(), town).total ? x : a));
      add("single-supplier", "Single supplier", "Everything from one supplier: one order and one point of contact.", one.flat());
    }
  }
  // Benchmark: what buying on headline unit price alone would look like.
  const cheap = active.map((l) => rows.filter((r) => r.line.id === l.id).reduce((a, r) => (r.offer.price < a.offer.price ? r : a)));
  add("lowest-unit", "Lowest unit price only", "Benchmark: choosing on unit price alone, ignoring delivery, stock and specification.", cheap.map((row) => ({ row, qty: row.line.qty })), cheap.flatMap((r) => r.issues.filter((i) => !i.startsWith("Quality")).map((i) => `${r.supplier.name}: ${i}`)));
  return plans;
}

export const planByKey = (plans: Plan[], key?: string) => plans.find((p) => p.key === key);

/** Landed unit cost for a line's selections — the figure passed to an estimate. */
export function landedUnit(sel: Selection[]) {
  const qty = sel.reduce((a, x) => a + x.qty, 0);
  return qty ? cents(sel.reduce((a, x) => a + x.qty * x.unitPrice + x.delivery, 0) / qty) : 0;
}
