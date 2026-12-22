"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button, Card } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export interface CalItem { id: string; date: string; label: string; kind: string; href?: string; onClick?: () => void; late?: boolean }
export const CAL_TONE: Record<string, string> = { "Site visit": "bg-violet-50 text-violet-800", Delivery: "bg-sky-50 text-sky-800", Milestone: "bg-emerald-50 text-emerald-800", "Quotation expiry": "bg-amber-50 text-amber-900" };
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Month calendar, Monday first. On small screens it lists only days with entries. */
export function MonthCalendar({ items, legend }: { items: CalItem[]; legend?: string[] }) {
  const [m, setM] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); }), [open, setOpen] = useState("");
  const start = new Date(m); start.setDate(1 - ((m.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; }).slice(0, new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate() + ((m.getDay() + 6) % 7) > 35 ? 42 : 35), now = iso(new Date());
  const Item = ({ x }: { x: CalItem }) => { const c = cn("block w-full cursor-pointer truncate rounded px-1.5 py-0.5 text-left text-[11px] hover:brightness-95", x.late ? "bg-red-50 text-red-800" : (CAL_TONE[x.kind] ?? "bg-slate-100 text-slate-700")); return x.href ? <Link href={x.href} className={c} title={`${x.kind}: ${x.label}`}>{x.label}</Link> : <button onClick={x.onClick} className={c} title={`${x.kind}: ${x.label}`}>{x.label}</button>; };
  return <Card data-testid="calendar"><div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5"><Button size="icon-sm" variant="ghost" aria-label="Previous month" onClick={() => setM(new Date(m.getFullYear(), m.getMonth() - 1, 1))}><ChevronLeft /></Button><p className="w-36 text-center text-sm font-semibold">{m.toLocaleDateString("en-ZA", { month: "long", year: "numeric" })}</p><Button size="icon-sm" variant="ghost" aria-label="Next month" onClick={() => setM(new Date(m.getFullYear(), m.getMonth() + 1, 1))}><ChevronRight /></Button>{legend && <div className="ml-auto flex flex-wrap gap-1.5 text-[11px]">{legend.map((l) => <span key={l} className={cn("rounded px-1.5 py-0.5", CAL_TONE[l] ?? "bg-slate-100 text-slate-700")}>{l}</span>)}</div>}</div>
    <div className="hidden grid-cols-7 border-b border-border text-center text-[11px] font-medium text-muted sm:grid">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d} className="py-1.5">{d}</span>)}</div>
    <div className="grid sm:grid-cols-7">{days.map((d) => { const k = iso(d), xs = items.filter((x) => x.date.slice(0, 10) === k), out = d.getMonth() !== m.getMonth(), all = open === k; return <div key={k} className={cn("min-w-0 border-b border-border p-1.5 sm:min-h-[104px] sm:border-r", out && "bg-slate-50/60", (!xs.length || out) && "hidden sm:block")}><p className={cn("tabular mb-1 text-[11px]", out ? "text-slate-300" : "text-slate-600", k === now && "inline-flex size-5 items-center justify-center rounded-full bg-brand font-semibold text-white")}>{d.getDate()}<span className="sm:hidden"> {d.toLocaleDateString("en-ZA", { month: "short", weekday: "short" })}</span></p><div className="space-y-0.5">{xs.slice(0, all ? 50 : 3).map((x) => <Item key={x.id} x={x} />)}{xs.length > 3 && !all && <button onClick={() => setOpen(k)} className="cursor-pointer text-[11px] text-muted hover:underline">+{xs.length - 3} more</button>}</div></div>; })}</div></Card>;
}
