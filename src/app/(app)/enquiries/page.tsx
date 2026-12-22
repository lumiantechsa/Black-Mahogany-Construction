"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Inbox, Plus, Zap } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { openModal } from "@/lib/store/ui";
import { PRIMARY } from "@/lib/data/seed";
import { ENQUIRY_SOURCES, ENQUIRY_STATUSES, PRIORITIES, type Enquiry } from "@/lib/types";
import { PROJECT_TYPES } from "@/lib/data/reference";
import type { EnquiryInput } from "@/lib/store";
import { DataTable, Two } from "@/components/data-table";
import { useTab } from "@/components/record";
import { Button } from "@/components/ui/primitives";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Segmented } from "@/components/ui/overlays";
import { DemoTag, EmployeeAvatar, PageHeader, PriorityBadge, SourceLabel, StatusBadge } from "@/components/shared";
import { cn, fmtRelative } from "@/lib/utils";

const INCOMING: { label: string; input: EnquiryInput }[] = [
  { label: "Email enquiry: concrete pumping", input: { source: "Email", projectType: "Concrete pumping", title: "Raft foundation pour, Centurion", town: "Centurion", description: "Good day. We need a boom pump for a raft foundation of about 85 cubic metres in Centurion. Reinforcement inspection is planned for next week. Please send your rate and availability.", customer: { name: "Zinhle Radebe", company: "Radebe Build Projects", email: "zinhle@radebebuild.example", phone: "+27 82 555 0171", type: "Main contractor" } } },
  { label: "WhatsApp enquiry: retaining wall", input: { source: "WhatsApp", projectType: "Retaining structures", title: "Retaining wall at a residence", town: "Pretoria", description: "Hi, the bank behind our house in Pretoria is slipping after the rain. We think we need a retaining wall. Can someone come and look? How much is a visit?", priority: "High", customer: { name: "Marius Coetzee", company: "", email: "marius@coetzee.example", phone: "+27 83 555 0148", type: "Residential" } } },
];
export default function EnquiriesPage() {
  const s = useApp(), router = useRouter(), sp = useSearchParams(), [view, setView] = useTab("open", "view");
  const cust = (e: Enquiry) => s.customers.find((c) => c.id === e.customerId);
  const receive = (fn: () => string, label: string) => { const id = fn(); toast("New enquiry received (simulated)", { description: label }); router.push(`/enquiries/${id}`); };
  const rows = s.enquiries.filter((e) => view === "archived" ? e.archived : !e.archived && (view === "all" || sp.get("status") || !["Won", "Lost"].includes(e.status)));
  return <div>
    <PageHeader title="Enquiries" description="Every customer enquiry in one inbox. Incoming channels are simulated." actions={<>
      <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="sm" data-testid="simulate-incoming"><Zap /> Simulate incoming</Button></DropdownMenuTrigger><DropdownMenuContent>
        {!s.enquiries.some((e) => e.id === PRIMARY.enquiry) && <DropdownMenuItem data-testid="receive-primary" onSelect={() => receive(s.receivePrimary, "Kgosi Ridge entrance civil works")}>Website enquiry: civil construction</DropdownMenuItem>}
        {INCOMING.map((x) => <DropdownMenuItem key={x.label} onSelect={() => receive(() => s.createEnquiry(x.input), x.input.title)}>{x.label}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>
      <Button size="sm" onClick={() => openModal("enquiry")} data-testid="new-enquiry"><Plus /> New enquiry</Button></>} />
    <Segmented className="mb-3" value={view} onChange={setView} options={[{ value: "open", label: <><Inbox /> Open</> }, { value: "all", label: "All" }, { value: "archived", label: "Archived" }]} />
    <DataTable key={`${view}${sp.get("status")}`} rows={rows} testId="enquiries-table" href={(e) => `/enquiries/${e.id}`} exportName="enquiries" initial={{ status: sp.get("status") ?? undefined }} defaultSort={{ key: "received", desc: true }} search={(e) => `${e.ref} ${e.title} ${e.description} ${cust(e)?.name} ${cust(e)?.company} ${e.town}`} searchPlaceholder="Search enquiries"
      filters={[{ key: "status", label: "Status", options: [...ENQUIRY_STATUSES], get: (e) => e.status }, { key: "source", label: "Source", options: [...ENQUIRY_SOURCES], get: (e) => e.source }, { key: "type", label: "Type", options: PROJECT_TYPES, get: (e) => e.projectType }, { key: "priority", label: "Priority", options: [...PRIORITIES], get: (e) => e.priority }]}
      rowClass={(e) => (e.unread ? "bg-accent-brand/[0.04]" : undefined)}
      columns={[
        { key: "title", header: "Enquiry", cell: (e) => <div className="flex items-center gap-2"><span className={cn("size-1.5 shrink-0 rounded-full", e.unread ? "bg-accent-brand" : "bg-transparent")} /><Two a={e.title} b={`${e.ref} · ${cust(e)?.name}${cust(e)?.company ? `, ${cust(e)?.company}` : ""}`} /></div>, sort: (e) => e.title, csv: (e) => `${e.ref} ${e.title}` },
        { key: "source", header: "Source", cell: (e) => <span className="flex items-center gap-1.5"><SourceLabel source={e.source} />{e.source !== "Manual" && <DemoTag />}</span>, csv: (e) => e.source },
        { key: "type", header: "Project type", cell: (e) => e.projectType, csv: (e) => e.projectType }, { key: "status", header: "Status", cell: (e) => <StatusBadge status={e.status} />, sort: (e) => ENQUIRY_STATUSES.indexOf(e.status), csv: (e) => e.status },
        { key: "next", header: "Next action", cell: (e) => <span className="text-xs text-slate-600">{e.nextAction}</span>, csv: (e) => e.nextAction }, { key: "priority", header: "Priority", cell: (e) => <PriorityBadge priority={e.priority} />, sort: (e) => PRIORITIES.indexOf(e.priority), csv: (e) => e.priority },
        { key: "assigned", header: "Assigned", cell: (e) => <EmployeeAvatar id={e.assignedId} /> }, { key: "received", header: "Received", cell: (e) => <span className="whitespace-nowrap text-xs text-muted">{fmtRelative(e.receivedAt)}</span>, sort: (e) => e.receivedAt, csv: (e) => e.receivedAt.slice(0, 10) },
      ]} /></div>;
}
