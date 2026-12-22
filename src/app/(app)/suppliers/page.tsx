"use client";
import { Plus, Star } from "lucide-react";
import { useApp } from "@/lib/store";
import { openModal } from "@/lib/store/ui";
import { usePermissions } from "@/lib/hooks";
import { MATERIAL_CATEGORIES } from "@/lib/data/reference";
import { onTimePct, orderOpen } from "@/lib/engines/metrics";
import { DataTable, Two } from "@/components/data-table";
import { Button } from "@/components/ui/primitives";
import { Badge, PageHeader, StatusBadge } from "@/components/shared";
import type { Supplier } from "@/lib/types";

export default function SuppliersPage() {
  const s = useApp(), { editSuppliers } = usePermissions(); const docs = (x: Supplier) => (["Expired", "Missing", "Pending"].find((d) => x.qualityDocs.some((q) => q.status === d)) ?? "Verified");
  const offers = (id: string) => s.offers.filter((o) => o.supplierId === id).length;
  return <div><PageHeader title="Suppliers" description="Fictional demonstration suppliers, prices and delivery records" actions={editSuppliers && <Button size="sm" onClick={() => openModal("supplier")} data-testid="new-supplier"><Plus /> New supplier</Button>} />
    <DataTable rows={s.suppliers} testId="suppliers-table" href={(x) => `/suppliers/${x.id}`} exportName="suppliers" initial={{ state: "Active" }} pageSize={20} search={(x) => `${x.name} ${x.contact} ${x.town} ${x.categories}`} searchPlaceholder="Search suppliers" filters={[{ key: "cat", label: "Category", options: MATERIAL_CATEGORIES, get: (x) => x.categories }, { key: "pref", label: "Preferred", options: ["Preferred", "Standard"], get: (x) => (x.preferred ? "Preferred" : "Standard") }, { key: "state", label: "Status", options: ["Active", "Archived"], get: (x) => (x.archived ? "Archived" : "Active") }]}
      columns={[{ key: "n", header: "Supplier", cell: (x) => <div className="flex items-center gap-1.5"><Two a={x.name} b={`${x.contact} · ${x.phone}`} />{x.preferred && <Star className="size-3.5 fill-highlight text-highlight" aria-label="Preferred supplier" />}</div>, sort: (x) => x.name, csv: (x) => x.name }, { key: "c", header: "Categories", cell: (x) => <div className="flex max-w-[280px] flex-wrap gap-1">{x.categories.slice(0, 3).map((c) => <Badge key={c}>{c}</Badge>)}{x.categories.length > 3 && <Badge>+{x.categories.length - 3}</Badge>}</div>, csv: (x) => x.categories.join("; ") }, { key: "t", header: "Depot", cell: (x) => x.town, sort: (x) => x.town, csv: (x) => x.town }, { key: "o", header: "Prices", right: true, cell: (x) => offers(x.id), sort: (x) => offers(x.id), csv: (x) => offers(x.id) }, { key: "p", header: "On time", right: true, cell: (x) => { const v = onTimePct(x); return v === null ? "No data" : <span className={v < 80 ? "text-red-700" : v < 90 ? "text-amber-700" : "text-emerald-700"}>{v}%</span>; }, sort: (x) => onTimePct(x) ?? 0, csv: (x) => onTimePct(x) ?? "" }, { key: "po", header: "Open orders", right: true, cell: (x) => s.orders.filter((o) => o.supplierId === x.id && orderOpen(o)).length, sort: (x) => s.orders.filter((o) => o.supplierId === x.id && orderOpen(o)).length }, { key: "q", header: "Documents", cell: (x) => <StatusBadge status={docs(x)} />, csv: docs }, { key: "te", header: "Terms", cell: (x) => <span className="text-xs">{x.terms}</span>, csv: (x) => x.terms }]} /></div>;
}
