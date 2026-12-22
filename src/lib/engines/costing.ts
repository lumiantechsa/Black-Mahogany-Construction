import type { CostLine, CostSection, Pricing, Quotation } from "@/lib/types";
import { COST_SECTIONS } from "@/lib/types";

/** Round to cents. The epsilon keeps values such as 1.005 from rounding down. */
export const cents = (n: number) => Math.round((n + Number.EPSILON * Math.sign(n || 1)) * 100) / 100;

export const lineTotal = (l: Pick<CostLine, "qty" | "unitCost" | "discountPct">) => cents(l.qty * l.unitCost * (1 - (l.discountPct || 0) / 100));

export interface Totals {
  sections: Record<CostSection, number>;
  direct: number; overhead: number; contingency: number; cost: number;
  profit: number; beforeDiscount: number; discount: number; net: number; vat: number; total: number;
  /** Realised after any discount. */
  marginPct: number; markupPct: number;
}

/**
 * Deterministic quotation arithmetic.
 *   direct cost → + overhead % → + contingency % (both on direct) = total cost
 *   markup mode: profit = cost × markup%      margin mode: price = cost ÷ (1 − margin%)
 *   → − discount → + VAT
 */
export function quoteTotals(q: Pick<Quotation, "lines" | "pricing">): Totals {
  const p: Pricing = q.pricing;
  const sections = Object.fromEntries(COST_SECTIONS.map((s) => [s, cents(q.lines.filter((l) => l.section === s).reduce((a, l) => a + lineTotal(l), 0))])) as Record<CostSection, number>;
  const direct = cents(COST_SECTIONS.reduce((a, s) => a + sections[s], 0));
  const overhead = cents((direct * p.overheadPct) / 100);
  const contingency = cents((direct * p.contingencyPct) / 100);
  const cost = cents(direct + overhead + contingency);
  const margin = Math.min(Math.max(p.marginPct, 0), 90);
  const beforeDiscount = p.mode === "markup" ? cents(cost * (1 + p.markupPct / 100)) : cents(cost / (1 - margin / 100));
  const discount = cents((beforeDiscount * p.discountPct) / 100);
  const net = cents(beforeDiscount - discount);
  const vat = p.vat === "standard" ? cents((net * p.vatRate) / 100) : 0;
  const profit = cents(net - cost);
  return { sections, direct, overhead, contingency, cost, profit, beforeDiscount, discount, net, vat, total: cents(net + vat), marginPct: net ? cents((profit / net) * 100) : 0, markupPct: cost ? cents((profit / cost) * 100) : 0 };
}

/**
 * Customer-facing line amounts: overhead, contingency, profit and discount are spread
 * across the direct-cost lines so cost and margin are never shown. The rounding
 * remainder is placed on the largest line so the amounts add up to the net total exactly.
 */
export function sellLines(q: Pick<Quotation, "lines" | "pricing">) {
  const t = quoteTotals(q);
  const f = t.direct ? t.net / t.direct : 0;
  const rows = q.lines.filter((l) => lineTotal(l) > 0).map((l) => ({ line: l, amount: cents(lineTotal(l) * f) }));
  if (rows.length) {
    const diff = cents(t.net - rows.reduce((a, r) => a + r.amount, 0));
    const big = rows.reduce((a, r) => (r.amount > a.amount ? r : a));
    big.amount = cents(big.amount + diff);
  }
  return rows.map((r) => ({ ...r, rate: r.line.qty ? cents(r.amount / r.line.qty) : r.amount }));
}
