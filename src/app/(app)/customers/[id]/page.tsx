"use client";
import { use } from "react";
import { Archive, MailPlus, MapPin, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { openModal } from "@/lib/store/ui";
import { usePermissions } from "@/lib/hooks";
import { quoteTotals } from "@/lib/engines/costing";
import { CommsPanel, DocsPanel, HistoryPanel, NotesPanel, NotFound, Panel, RecordHeader, RelatedList } from "@/components/record";
import { Button } from "@/components/ui/primitives";
import { Badge, EmployeeAvatar, InfoRow, Kpi } from "@/components/shared";
import { fmtDate, fmtDateTime, rand, randCompact, sum } from "@/lib/utils";

export default function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params), s = useApp(), { viewFinance } = usePermissions(), c = s.customers.find((x) => x.id === id);
  if (!c) return <NotFound label="customer" href="/customers" />;
  const enq = s.enquiries.filter((x) => x.customerId === id), vis = s.visits.filter((x) => x.customerId === id), quo = s.quotations.filter((x) => x.customerId === id), prj = s.projects.filter((x) => x.customerId === id);
  const ids = [id, ...enq.map((x) => x.id), ...vis.map((x) => x.id), ...quo.map((x) => x.id), ...prj.map((x) => x.id)];
  return <div className="space-y-4">
    <RecordHeader back={{ href: "/customers", label: "Customers" }} title={c.name} badges={<><Badge tone="navy">{c.type}</Badge>{c.archived && <Badge>Archived</Badge>}</>} meta={<><span>{c.company || "Private customer"}</span><span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{c.town}</span></>} actions={<><Button size="sm" variant="outline" onClick={() => { s.patch("customers", id, { archived: !c.archived }, c.archived ? "Customer restored" : "Customer archived"); toast.success(c.archived ? "Customer restored" : "Customer archived"); }}><Archive /> {c.archived ? "Restore" : "Archive"}</Button><Button size="sm" variant="outline" onClick={() => openModal("customer", id)}><Pencil /> Edit</Button><Button size="sm" variant="outline" onClick={() => openModal("message", undefined, { partyType: "customer", partyId: id })}><MailPlus /> Message</Button><Button size="sm" onClick={() => openModal("enquiry", undefined, { customerId: id })}><Plus /> New enquiry</Button></>} />
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Kpi label="Enquiries" value={enq.length} sub={`${enq.filter((e) => !["Won", "Lost"].includes(e.status)).length} open`} /><Kpi label="Quotations" value={quo.length} sub={viewFinance ? `${randCompact(sum(quo.filter((q) => q.status === "Sent"), (q) => quoteTotals(q).net))} outstanding` : undefined} /><Kpi label="Projects" value={prj.length} sub={`${prj.filter((p) => p.status !== "Completed").length} active`} /><Kpi label="Contract value" value={viewFinance ? randCompact(sum(prj, (p) => p.value)) : "Restricted"} sub={viewFinance ? "Excluding VAT" : "Finance access required"} /></div>
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]"><div className="min-w-0 space-y-4">
      <div className="grid gap-4 md:grid-cols-2"><Panel title="Enquiries" flush><RelatedList items={enq.map((e) => ({ href: `/enquiries/${e.id}`, label: e.title, meta: `${e.ref} · ${fmtDate(e.receivedAt)}`, status: e.status }))} /></Panel><Panel title="Site visits" flush><RelatedList items={vis.map((v) => ({ href: `/site-visits/${v.id}`, label: v.address, meta: `${v.ref} · ${fmtDateTime(v.start)}`, status: v.status }))} /></Panel><Panel title="Quotations" flush><RelatedList items={quo.map((q) => ({ href: `/quotations/${q.id}`, label: q.title, meta: `${q.ref}${viewFinance ? ` · ${rand(quoteTotals(q).total)} incl. VAT` : ""}`, status: q.status }))} /></Panel><Panel title="Projects" flush><RelatedList items={prj.map((p) => ({ href: `/projects/${p.id}`, label: p.name, meta: `${p.ref} · ${p.progress}% complete`, status: p.status }))} /></Panel></div>
      <CommsPanel ids={ids} compose={{ partyType: "customer", partyId: id }} /><HistoryPanel ids={ids} limit={40} title="Timeline" /></div>
      <div className="space-y-4"><Panel title="Contact details"><InfoRow label="Telephone" value={c.phone || "Not provided"} /><InfoRow label="Email" value={<span className="break-all">{c.email || "Not provided"}</span>} /><InfoRow label="Address" value={c.address || c.town} /><InfoRow label="Customer since" value={fmtDate(c.createdAt)} /><p className="mt-2 text-xs text-muted">Assigned employees</p><div className="mt-1.5 space-y-1.5">{c.assignedIds.length ? c.assignedIds.map((x) => <div key={x}><EmployeeAvatar id={x} withName sub /></div>) : <span className="text-sm text-slate-500">None assigned</span>}</div></Panel><DocsPanel ids={ids} link={{ type: "customer", id }} /><NotesPanel c="customers" id={id} /></div></div></div>;
}
