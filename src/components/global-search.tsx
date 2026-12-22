"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useApp } from "@/lib/store";
import { useUI } from "@/lib/store/ui";
import { usePermissions } from "@/lib/hooks";
import type { ModuleKey } from "@/lib/data/settings";
import { Dialog, DialogContent } from "@/components/ui/overlays";
import { Dialog as D } from "radix-ui";
import { cn } from "@/lib/utils";

export function GlobalSearch() {
  const open = useUI((s) => s.searchOpen), set = useUI((s) => s.set);
  useEffect(() => { const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); set({ searchOpen: true }); } }; window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [set]);
  return <Dialog open={open} onOpenChange={(o) => set({ searchOpen: o })}>{open && <DialogContent className="top-[22%] translate-y-0"><D.Title className="sr-only">Search</D.Title><Inner close={() => set({ searchOpen: false })} /></DialogContent>}</Dialog>;
}
function Inner({ close }: { close: () => void }) {
  const router = useRouter(), s = useApp(), { can } = usePermissions();
  const [q, setQ] = useState(""), [i, setI] = useState(0);
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase().split(/\s+/).filter(Boolean); if (!t.length) return [];
    const all: { mod: ModuleKey; type: string; label: string; sub: string; href: string }[] = [
      ...s.materials.map((x) => ({ mod: "catalogue" as const, type: "Material", label: x.name, sub: `${x.sku} · ${x.spec}`, href: `/catalogue/${x.id}` })), ...s.suppliers.map((x) => ({ mod: "suppliers" as const, type: "Supplier", label: x.name, sub: `${x.town} · ${x.categories.join(", ")}`, href: `/suppliers/${x.id}` })),
      ...s.projects.map((x) => ({ mod: "projects" as const, type: "Project", label: x.name, sub: x.ref, href: `/projects/${x.id}` })), ...s.customers.map((x) => ({ mod: "customers" as const, type: "Customer", label: x.name, sub: x.company, href: `/customers/${x.id}` })),
      ...s.enquiries.map((x) => ({ mod: "enquiries" as const, type: "Enquiry", label: x.title, sub: x.ref, href: `/enquiries/${x.id}` })), ...s.quotations.map((x) => ({ mod: "quotations" as const, type: "Quotation", label: x.title, sub: `${x.ref} · ${x.status}`, href: `/quotations/${x.id}` })),
      ...s.sourcing.map((x) => ({ mod: "sourcing" as const, type: "Sourcing", label: x.title, sub: x.ref, href: `/sourcing/${x.id}` })), ...s.procurement.map((x) => ({ mod: "procurement" as const, type: "Procurement", label: x.title, sub: x.ref, href: `/procurement/${x.id}` })), ...s.orders.map((x) => ({ mod: "procurement" as const, type: "Order", label: x.ref, sub: s.suppliers.find((y) => y.id === x.supplierId)?.name ?? "", href: `/procurement/orders/${x.id}` })),
    ];
    return all.filter((x) => can(x.mod) && t.every((w) => `${x.label} ${x.sub} ${x.type}`.toLowerCase().includes(w))).slice(0, 12);
  }, [q, s, can]);
  const go = (h?: string) => { if (h) { router.push(h); close(); } };
  return (
    <div>
      <div className="flex items-center gap-2 border-b border-border px-4 pr-10"><Search className="size-4 text-slate-400" /><input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setI(Math.min(i + 1, hits.length - 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setI(Math.max(0, i - 1)); } if (e.key === "Enter") go(hits[i]?.href); }} placeholder="Search records" aria-label="Search records" className="h-12 flex-1 bg-transparent text-sm outline-none" data-testid="search-input" /></div>
      <ul className="max-h-80 overflow-y-auto p-1.5">{hits.map((h, n) => <li key={h.href}><button onClick={() => go(h.href)} onMouseEnter={() => setI(n)} className={cn("flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left", n === i && "bg-slate-100")}><span className="w-20 shrink-0 text-[11px] text-muted">{h.type}</span><span className="min-w-0"><span className="block truncate text-sm">{h.label}</span><span className="block truncate text-xs text-muted">{h.sub}</span></span></button></li>)}{q && !hits.length && <li className="px-3 py-6 text-center text-sm text-muted">No records found</li>}{!q && <li className="px-3 py-6 text-center text-sm text-muted">Type a material, supplier, customer or reference</li>}</ul>
    </div>
  );
}
