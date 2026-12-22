"use client";
import type { jsPDF } from "jspdf";
import type { UserOptions } from "jspdf-autotable";
import type { DocRecord, PurchaseOrder, Quotation, SiteVisit, SourcingRequest } from "@/lib/types";
import { branding } from "@/config/branding";
import { useApp } from "@/lib/store";
import { quoteTotals, sellLines } from "@/lib/engines/costing";
import { buildPlans, compareOffers } from "@/lib/engines/sourcing";
import { orderTotal } from "@/lib/engines/metrics";
import { fmtDate, rand } from "@/lib/utils";

const DARK: [number, number, number] = [46, 23, 17], ACCENT: [number, number, number] = [163, 81, 43], GREY: [number, number, number] = [100, 100, 105];
const M = 16, W = 210;
/** Built-in PDF fonts cover Western characters only, so other symbols are replaced. */
const clean = (t: string) => t.replace(/[–—−]/g, "-").replace(/→/g, ">").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/•/g, "-").replace(/[^\x20-\x7e\n\u00a0-\u00ff]/g, "");
const money = (n: number) => rand(n, true);

interface Kit { doc: jsPDF; y: number; table: (o: UserOptions) => void; text: (t: string, o?: { size?: number; bold?: boolean; color?: [number, number, number]; gap?: number }) => void; heading: (t: string) => void; pair: (left: [string, string][], right: [string, string][]) => void; finish: (footer: string) => Blob }

async function start(title: string, refNo: string, meta: string[] = []): Promise<Kit> {
  const [{ jsPDF: PDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new PDF({ unit: "mm", format: "a4", compress: true });
  const co = useApp.getState().settings.company;
  doc.setProperties({ title: `${title} ${refNo}`.trim(), author: branding.company.name });
  doc.setFillColor(...DARK).roundedRect(M, 14, 12, 12, 1.5, 1.5, "F");
  doc.setFont("helvetica", "bold").setFontSize(12).setTextColor(255, 255, 255).text(branding.logo.monogram, M + 6, 21.6, { align: "center" });
  doc.setTextColor(...DARK).setFontSize(12.5).text(branding.company.name.toUpperCase(), M + 16, 19);
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...GREY).text(clean(branding.company.tagline.replace(/·/g, "|")), M + 16, 24);
  doc.text(clean(`${co.address}\n${co.phone}  |  ${co.email}\n${co.vatNo}  |  ${co.regNo}`), M, 32);
  doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(...ACCENT).text(clean(title), W - M, 20, { align: "right" });
  doc.setFontSize(10).setTextColor(...DARK).text(refNo, W - M, 26, { align: "right" });
  doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...GREY);
  meta.forEach((t, i) => doc.text(clean(t), W - M, 31 + i * 4.2, { align: "right" }));
  doc.setDrawColor(...ACCENT).setLineWidth(0.5).line(M, 46, W - M, 46);
  const k: Kit = {
    doc, y: 53,
    table: (o) => { autoTable(doc, { startY: k.y, margin: { left: M, right: M, bottom: 20 }, styles: { fontSize: 8.5, cellPadding: 1.8, textColor: [40, 40, 45], lineColor: [228, 224, 221], lineWidth: 0.1, overflow: "linebreak" }, headStyles: { fillColor: DARK, textColor: 255, fontStyle: "bold" }, alternateRowStyles: { fillColor: [250, 248, 247] }, footStyles: { fillColor: [242, 236, 233], textColor: DARK, fontStyle: "bold" }, didParseCell: (d) => { d.cell.text = d.cell.text.map(clean); }, ...o }); k.y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6; },
    text: (t, o = {}) => {
      doc.setFont("helvetica", o.bold ? "bold" : "normal").setFontSize(o.size ?? 9).setTextColor(...(o.color ?? [50, 50, 55]));
      const h = (o.size ?? 9) * 0.45;
      for (const line of doc.splitTextToSize(clean(t), W - 2 * M) as string[]) { if (k.y > 275) { doc.addPage(); k.y = 20; } doc.text(line, M, k.y); k.y += h; }
      k.y += o.gap ?? 2;
    },
    heading: (t) => { if (k.y > 262) { doc.addPage(); k.y = 20; } k.y += 1; k.text(t, { size: 10, bold: true, color: ACCENT, gap: 1.5 }); },
    pair: (l, r) => { const col = (xs: [string, string][], x: number) => { let y = k.y; for (const [a, b] of xs) { doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(...GREY).text(clean(a), x, y); doc.setFontSize(9).setTextColor(40, 40, 45); const ls = doc.splitTextToSize(clean(b || "-"), 84) as string[]; doc.text(ls, x, y + 4); y += 4 + ls.length * 4 + 2; } return y; }; k.y = Math.max(col(l, M), col(r, W / 2 + 4)) + 2; },
    finish: (footer) => { const n = doc.getNumberOfPages(); for (let i = 1; i <= n; i++) { doc.setPage(i).setFont("helvetica", "normal").setFontSize(7.5).setTextColor(...GREY); doc.text(clean(footer), M, 289); doc.text(`Page ${i} of ${n}`, W - M, 289, { align: "right" }); } return doc.output("blob"); },
  };
  return k;
}

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const DEMO = "Demonstration document using fictional data. Not a valid commercial document.";

export async function quotationPdf(q: Quotation) {
  const s = useApp.getState(), c = s.customers.find((x) => x.id === q.customerId), t = quoteTotals(q), rows = sellLines(q);
  const k = await start("QUOTATION", `${q.ref}${q.revision > 1 ? ` Rev ${q.revision}` : ""}`, [`Date: ${fmtDate(q.approvedAt ?? q.createdAt)}`, `Valid until: ${fmtDate(q.validUntil)}`, ...(["Draft", "Awaiting approval"].includes(q.status) ? ["DRAFT: NOT YET APPROVED"] : [])]);
  k.pair([["Prepared for", `${c?.company || c?.name}\n${c?.company ? `Attention: ${c?.name}` : ""}`.trim()], ["Contact", `${c?.email}  |  ${c?.phone}`]], [["Project", q.title], ["Site", q.address || q.town]]);
  if (q.scope) { k.heading("Scope of work"); k.text(q.scope); }
  k.heading("Schedule of quantities and rates");
  const body: (string | { content: string; colSpan: number; styles: object })[][] = []; let n = 0;
  for (const sec of [...new Set(rows.map((r) => r.line.section))]) { body.push([{ content: sec, colSpan: 6, styles: { fontStyle: "bold", fillColor: [242, 236, 233], textColor: DARK } }]); for (const r of rows.filter((x) => x.line.section === sec)) body.push([String(++n), r.line.description, String(r.line.qty), r.line.unit, money(r.rate), money(r.amount)]); }
  k.table({ head: [["#", "Description", "Qty", "Unit", "Rate", "Amount"]], body, alternateRowStyles: {}, columnStyles: { 0: { cellWidth: 9 }, 2: { halign: "right", cellWidth: 18 }, 3: { cellWidth: 16 }, 4: { halign: "right", cellWidth: 30 }, 5: { halign: "right", cellWidth: 32 } } });
  k.table({ body: [["Subtotal excluding VAT", money(t.net)], ...(t.discount ? [[`Discount included (${q.pricing.discountPct}%)`, money(t.discount)]] : []), [q.pricing.vat === "standard" ? `VAT at ${q.pricing.vatRate}%` : q.pricing.vat === "zero-rated" ? "VAT (zero-rated)" : "VAT not applicable", money(t.vat)]], foot: [["Total", money(t.total)]], margin: { left: 110, right: M }, columnStyles: { 1: { halign: "right" } }, footStyles: { fillColor: DARK, textColor: 255, fontStyle: "bold" }, didParseCell: (d) => { if (d.column.index === 1) d.cell.styles.halign = "right"; } });
  if (q.assumptions) { k.heading("Assumptions"); k.text(q.assumptions); }
  if (q.exclusions) { k.heading("Exclusions"); k.text(q.exclusions); }
  k.heading("Terms and conditions"); k.text(q.terms, { size: 8 });
  if (k.y > 255) { k.doc.addPage(); k.y = 30; }
  k.y += 14; k.doc.setDrawColor(150).setLineWidth(0.2).line(M, k.y, 90, k.y).line(120, k.y, W - M, k.y); k.doc.setFontSize(8).setTextColor(...GREY).text("Accepted by customer: name, signature and date", M, k.y + 4).text(`For ${branding.company.name}`, 120, k.y + 4);
  return { blob: k.finish(DEMO), name: `${q.ref} Quotation.pdf` };
}

export async function orderPdf(o: PurchaseOrder) {
  const s = useApp.getState(), sup = s.suppliers.find((x) => x.id === o.supplierId), p = s.projects.find((x) => x.id === o.projectId);
  const k = await start("PURCHASE ORDER", o.ref, [`Issued: ${fmtDate(o.issuedAt)}`, `Deliver by: ${fmtDate(o.expectedDate)}`]);
  k.pair([["Supplier", `${sup?.name}\nAttention: ${sup?.contact}`], ["Contact", `${sup?.email}  |  ${sup?.phone}`], ["Payment terms", sup?.terms ?? ""]], [["Deliver to", p ? `${p.name}\n${p.address}` : o.town], ["Project reference", p?.ref ?? "Stock"], ["Status", o.status]]);
  k.table({ head: [["#", "Description", "Qty", "Unit", "Unit price", "Amount"]], body: o.lines.map((l, i) => [String(i + 1), `${l.description}\n${s.materials.find((m) => m.id === l.materialId)?.spec ?? ""}`, String(l.qty), l.unit, money(l.unitPrice), money(l.qty * l.unitPrice)]), columnStyles: { 0: { cellWidth: 9 }, 2: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" } } });
  const net = orderTotal(o), rate = s.settings.pricing.vatRate, vat = Math.round(net * rate) / 100;
  k.table({ body: [["Materials", money(net - o.delivery)], ["Delivery", money(o.delivery)], ["Subtotal excluding VAT", money(net)], [`VAT at ${rate}%`, money(vat)]], foot: [["Order total", money(net + vat)]], margin: { left: 110, right: M }, didParseCell: (d) => { if (d.column.index === 1) d.cell.styles.halign = "right"; } });
  k.heading("Conditions"); k.text("1. Quote the purchase order number on delivery notes and invoices.\n2. Test certificates must accompany materials where a specification is stated.\n3. Short or damaged deliveries are recorded on the goods received note and are not payable until corrected.", { size: 8 });
  return { blob: k.finish(`${DEMO} No order is sent to a real supplier.`), name: `${o.ref} Purchase order.pdf` };
}

export async function comparisonPdf(r: SourcingRequest) {
  const s = useApp.getState(), rows = compareOffers(s, r.lines, r.town, r.requiredDate), plans = buildPlans(s, r.lines, rows, r.town);
  const k = await start("SUPPLIER COMPARISON", r.ref, [`Date: ${fmtDate(new Date())}`, `Delivery: ${r.town}`]);
  k.text(r.title, { size: 12, bold: true, color: DARK }); if (r.text) k.text(r.text);
  for (const l of r.lines) {
    k.heading(`${l.description}: ${l.qty.toLocaleString("en-US")} ${l.unit}`);
    k.table({ head: [["Supplier", "Unit price", "Subtotal", "Delivery", "Landed cost", "Stock", "Lead", "Notes"]], body: rows.filter((x) => x.line.id === l.id).map((x) => [`${x.supplier.name}${r.selections.some((y) => y.lineId === l.id && y.offerId === x.offer.id) ? " (selected)" : ""}`, money(x.offer.price), money(x.subtotal), money(x.delivery), money(x.landed), x.offer.stock.toLocaleString("en-US"), `${x.offer.leadDays} d`, x.issues.join("; ") || "Suitable"]), styles: { fontSize: 7.5, cellPadding: 1.4 }, columnStyles: { 0: { cellWidth: 32 }, 7: { cellWidth: 42 } } });
  }
  k.heading("Purchasing options");
  k.table({ head: [["Option", "Suppliers", "Materials", "Delivery", "Total", "Lead", "Status"]], body: plans.map((p) => [p.name, p.suppliers.join(", "), money(p.materials), money(p.delivery), money(p.total), `${p.leadDays} d`, p.complete ? "Suitable" : p.issues.join("; ")]), styles: { fontSize: 7.5, cellPadding: 1.4 } });
  if (r.recommendation) { k.heading(`AI recommendation (${r.recommendation.model})`); k.text(r.recommendation.summary); r.recommendation.tradeoffs.forEach((t) => k.text(`- ${t}`, { gap: 0.5 })); }
  return { blob: k.finish("Fictional supplier data for demonstration. Amounts exclude VAT."), name: `${r.ref} Supplier comparison.pdf` };
}

export async function assessmentPdf(v: SiteVisit) {
  const s = useApp.getState(), c = s.customers.find((x) => x.id === v.customerId), e = s.employees.find((x) => x.id === v.engineerId);
  const k = await start("SITE ASSESSMENT", v.ref, [`Visit: ${fmtDate(v.start)}`]);
  k.pair([["Customer", c?.company || c?.name || ""], ["Site", v.address]], [["Engineer", e?.name ?? "Unassigned"], ["Status", v.status]]);
  for (const [h, t] of [["Ground conditions", v.report.ground], ["Access", v.report.access], ["Existing services", v.report.services], ["Risks", v.report.risks], ["Observations", v.report.observations], ["Recommendations", v.report.recommendations], ["Quantity surveyor notes", v.qsNotes]]) if (t) { k.heading(h); k.text(t); }
  if (v.measurements.length) { k.heading("Measurements"); k.table({ head: [["Item", "Value", "Unit"]], body: v.measurements.map((m) => [m.label, m.value, m.unit]) }); }
  k.heading("Checklist"); k.table({ body: v.checklist.map((x) => [x.label, x.done ? "Done" : "Outstanding"]) });
  if (v.draft) { k.heading(`Draft project scope (${v.draft.reviewed ? "reviewed" : "for review"})`); k.text(v.draft.scope); }
  return { blob: k.finish("Demonstration report. Engineering decisions remain with the appointed professional."), name: `${v.ref} Site assessment.pdf` };
}

export async function tablePdf(title: string, subtitle: string, tables: { heading: string; head: string[]; rows: (string | number)[][] }[]) {
  const k = await start(title.toUpperCase(), "", [subtitle, `Printed: ${fmtDate(new Date())}`]);
  for (const t of tables) { k.heading(t.heading); k.table({ head: [t.head], body: t.rows.map((r) => r.map(String)), styles: { fontSize: 8, cellPadding: 1.5 } }); }
  return { blob: k.finish("Fictional demonstration figures. Not actual client results."), name: `${title}.pdf` };
}

export async function documentPdf(d: DocRecord) {
  const k = await start(d.category.toUpperCase(), "", [`Date: ${fmtDate(d.at)}`]);
  d.text.split("\n").forEach((l, i) => (l.trim() ? k.text(l, { bold: i === 0, size: i === 0 ? 11 : 9, gap: 1 }) : (k.y += 2)));
  return { blob: k.finish("Fictional sample document."), name: d.name };
}

/** Generate a PDF, save it to Documents and download it. */
export async function generateAndFile(kind: "quotation" | "order" | "comparison" | "assessment", id: string) {
  const { putFile } = await import("@/lib/files"); const { uid } = await import("@/lib/utils");
  const s = useApp.getState();
  const q = s.quotations.find((x) => x.id === id), o = s.orders.find((x) => x.id === id), r = s.sourcing.find((x) => x.id === id), v = s.visits.find((x) => x.id === id);
  const out = kind === "quotation" ? await quotationPdf(q!) : kind === "order" ? await orderPdf(o!) : kind === "comparison" ? await comparisonPdf(r!) : await assessmentPdf(v!);
  const refs = kind === "quotation" ? [{ type: "quotation" as const, id }, { type: "customer" as const, id: q!.customerId }, ...(q!.projectId ? [{ type: "project" as const, id: q!.projectId }] : [])] : kind === "order" ? [{ type: "po" as const, id }, { type: "supplier" as const, id: o!.supplierId }, ...(o!.projectId ? [{ type: "project" as const, id: o!.projectId }] : [])] : kind === "comparison" ? [{ type: "sourcing" as const, id }] : [{ type: "visit" as const, id }, { type: "customer" as const, id: v!.customerId }];
  const category = kind === "quotation" ? "Customer quotation" as const : kind === "order" ? "Purchase order" as const : kind === "comparison" ? "Internal report" as const : "Site assessment report" as const;
  const text = kind === "quotation" ? `QUOTATION ${q!.ref} REV ${q!.revision}\n\n${q!.title}\n\n${q!.scope}\n\n${sellLines(q!).map((l) => `${l.line.description} | ${l.line.qty} ${l.line.unit} | ${money(l.amount)}`).join("\n")}\n\nTotal including VAT: ${money(quoteTotals(q!).total)}\nValid until: ${q!.validUntil}` : kind === "order" ? `PURCHASE ORDER ${o!.ref}\n\n${o!.lines.map((l) => `${l.description} | ${l.qty} ${l.unit} | ${money(l.unitPrice)}`).join("\n")}\n\nDelivery: ${money(o!.delivery)}\nTotal excluding VAT: ${money(orderTotal(o!))}` : kind === "comparison" ? `SUPPLIER COMPARISON ${r!.ref}\n\n${r!.title}\n${r!.recommendation?.summary ?? ""}` : `SITE ASSESSMENT ${v!.ref}\n\n${Object.values(v!.report).filter(Boolean).join("\n\n")}`;
  const old = s.documents.find((d) => d.name === out.name); if (old) s.deleteDocument(old.id);
  const did = uid("doc"); const stored = await putFile(did, out.blob);
  s.addDocument({ id: did, name: out.name, category, mime: "application/pdf", size: out.blob.size, refs, text, stored });
  saveBlob(out.blob, out.name);
  return out.name;
}
