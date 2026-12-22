"use client";
import { use } from "react";
import Link from "next/link";
import { Archive, PackageSearch, Pencil, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { openModal } from "@/lib/store/ui";
import { usePermissions } from "@/lib/hooks";
import { DataTable, Two } from "@/components/data-table";
import { HistoryPanel, NotFound, Panel, RecordHeader } from "@/components/record";
import { HBarList, SERIES, TrendLine } from "@/components/charts";
import { Button } from "@/components/ui/primitives";
import { Badge, InfoRow, StatusBadge } from "@/components/shared";
import { fmtDate, rand } from "@/lib/utils";

export default function MaterialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params), s = useApp(), { editCatalogue, can, procure } = usePermissions(), m = s.materials.find((x) => x.id === id);
  if (!m) return <NotFound label="material" href="/catalogue" />;
  const offers = s.offers.filter((o) => o.materialId === id), name = (x: string) => s.suppliers.find((y) => y.id === x)?.name ?? "";
  return <div className="space-y-4"><RecordHeader back={{ href: "/catalogue", label: "Material Catalogue" }} title={m.name} badges={<><Badge tone="navy">{m.category}</Badge>{m.archived && <Badge>Archived</Badge>}</>} meta={<><span>{m.sku}</span><span>{m.spec}</span></>} actions={<>{editCatalogue && <><Button size="sm" variant="outline" onClick={() => { s.patch("materials", id, { archived: !m.archived }, m.archived ? "Catalogue item restored" : "Catalogue item archived"); toast.success(m.archived ? "Item restored" : "Item archived"); }}><Archive /> {m.archived ? "Restore" : "Archive"}</Button><Button size="sm" variant="outline" onClick={() => openModal("material", id)} data-testid="edit-material"><Pencil /> Edit</Button></>}{can("procurement") && procure && <Button size="sm" variant="outline" onClick={() => openModal("procurement", undefined, { materialId: id })}><ShoppingCart /> Procure</Button>}{can("sourcing") && <Button size="sm" asChild><Link href={`/sourcing/new?q=${encodeURIComponent(`100 ${m.unit} of ${m.name}`)}`}><PackageSearch /> Source</Link></Button>}</>} />
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]"><div className="min-w-0 space-y-4"><Panel title="Default price history"><TrendLine money data={m.history.map((h) => ({ name: fmtDate(h.at).slice(3), price: h.price }))} series={[{ key: "price", label: "Default price", color: SERIES[0] }]} /></Panel>
      <DataTable rows={offers} empty="No supplier prices recorded" columns={[{ key: "s", header: "Supplier", cell: (o) => <Two a={name(o.supplierId)} b={o.spec} />, sort: (o) => name(o.supplierId) }, { key: "p", header: "Unit price", right: true, cell: (o) => rand(o.price, true), sort: (o) => o.price }, { key: "a", header: "Available", right: true, cell: (o) => o.stock.toLocaleString("en-US"), sort: (o) => o.stock }, { key: "l", header: "Lead time", cell: (o) => `${o.leadDays} days`, sort: (o) => o.leadDays }, { key: "m", header: "Specification", cell: (o) => <Badge tone={o.grade === m.grade ? "green" : "red"}>{o.grade === m.grade ? "Meets" : "Does not meet"}</Badge> }, { key: "d", header: "Documents", cell: (o) => <StatusBadge status={o.docs} /> }, { key: "v", header: "Valid until", cell: (o) => fmtDate(o.validUntil), sort: (o) => o.validUntil }]} defaultSort={{ key: "p" }} href={(o) => `/suppliers/${o.supplierId}?tab=pricing`} /></div>
      <div className="space-y-4"><Panel title="Item details"><InfoRow label="Default price" value={<span className="tabular font-semibold" data-testid="material-price">{rand(m.price, true)}</span>} /><InfoRow label="Unit" value={m.unit} /><InfoRow label="Mass per unit" value={m.massKg ? `${m.massKg} kg` : "Not recorded"} /><InfoRow label="Grade code" value={m.grade} /><InfoRow label="Last updated" value={fmtDate(m.updatedAt)} />{m.notes && <p className="mt-2 text-sm text-slate-600">{m.notes}</p>}</Panel><Panel title="Supplier unit prices" sub="Excluding delivery">{offers.length ? <HBarList money color={SERIES[1]} data={[...offers].sort((a, b) => a.price - b.price).map((o) => ({ name: name(o.supplierId), value: o.price }))} /> : <p className="text-sm text-muted">None</p>}</Panel><HistoryPanel ids={[id]} /></div></div></div>;
}
