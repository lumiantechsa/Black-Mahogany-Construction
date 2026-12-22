"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarDays, List, Plus } from "lucide-react";
import { useApp } from "@/lib/store";
import { openModal } from "@/lib/store/ui";
import { usePermissions } from "@/lib/hooks";
import { DataTable, Two } from "@/components/data-table";
import { MonthCalendar } from "@/components/calendar";
import { Button } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/overlays";
import { EmployeeAvatar, Kpi, PageHeader, StatusBadge } from "@/components/shared";
import { fmtDateTime, fmtTime, rand, sum } from "@/lib/utils";

export default function SiteVisitsPage() {
  const s = useApp(), sp = useSearchParams(), { editVisits } = usePermissions(), [view, setView] = useState<"list" | "calendar">("list"), pending = sp.get("payment") === "pending", cust = (id: string) => s.customers.find((c) => c.id === id);
  const [only, setOnly] = useState(pending); const rows = s.visits.filter((v) => !only || (v.status === "Scheduled" && v.payment !== "Payment received"));
  return <div className="space-y-4"><PageHeader className="mb-0" title="Site Visits" description={`Charged site assessments. Standard fee ${rand(s.settings.visits.fee)} excluding VAT.`} actions={<><Segmented value={view} onChange={setView} options={[{ value: "list", label: <><List /> List</> }, { value: "calendar", label: <><CalendarDays /> Calendar</> }]} />{editVisits && <Button size="sm" onClick={() => openModal("visit")} data-testid="new-visit"><Plus /> Schedule visit</Button>}</>} />
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Kpi label="Upcoming" value={s.visits.filter((v) => ["Scheduled", "Approved"].includes(v.status)).length} /><Kpi label="Awaiting payment" value={s.visits.filter((v) => v.status === "Scheduled" && v.payment !== "Payment received").length} tone="warn" /><Kpi label="Completed" value={s.visits.filter((v) => v.status === "Completed").length} /><Kpi label="Visit fees received" value={rand(sum(s.visits.filter((v) => v.payment === "Payment received"), (v) => v.fee))} sub="Simulated payments" /></div>
    {view === "calendar" ? <MonthCalendar items={s.visits.filter((v) => v.status !== "Cancelled").map((v) => ({ id: v.id, date: v.start, kind: "Site visit", label: `${fmtTime(v.start)} ${cust(v.customerId)?.name}`, href: `/site-visits/${v.id}` }))} /> : <><Segmented value={only ? "pending" : "all"} onChange={(v) => setOnly(v === "pending")} options={[{ value: "all", label: "All visits" }, { value: "pending", label: "Payment to confirm" }]} /><DataTable key={String(only)} rows={rows} testId="visits-table" exportName="site-visits" href={(v) => `/site-visits/${v.id}`} defaultSort={{ key: "d", desc: true }} search={(v) => `${v.ref} ${cust(v.customerId)?.name} ${cust(v.customerId)?.company} ${v.address}`} searchPlaceholder="Search site visits" filters={[{ key: "s", label: "Status", options: ["Scheduled", "Approved", "Completed", "Cancelled"], get: (v) => v.status }]} columns={[{ key: "c", header: "Customer", cell: (v) => <Two a={cust(v.customerId)?.name} b={`${v.ref} · ${v.address}`} />, sort: (v) => cust(v.customerId)?.name ?? "", csv: (v) => `${v.ref} ${cust(v.customerId)?.name}` }, { key: "d", header: "Date", cell: (v) => <span className="whitespace-nowrap">{fmtDateTime(v.start)}</span>, sort: (v) => v.start, csv: (v) => v.start }, { key: "e", header: "Engineer", cell: (v) => <EmployeeAvatar id={v.engineerId} withName />, csv: (v) => s.employees.find((e) => e.id === v.engineerId)?.name }, { key: "f", header: "Fee", right: true, cell: (v) => rand(v.fee), csv: (v) => v.fee }, { key: "p", header: "Payment", cell: (v) => <StatusBadge status={v.payment} />, csv: (v) => v.payment }, { key: "s", header: "Status", cell: (v) => <StatusBadge status={v.status} />, csv: (v) => v.status }]} /></>}</div>;
}
