"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, Banknote, ClipboardList, FileCheck2, FileText, FolderKanban, Inbox, MapPin, PackageSearch, PiggyBank, Plus, ReceiptText, ShoppingCart, Truck, Wallet } from "lucide-react";
import { useApp } from "@/lib/store";
import { openModal } from "@/lib/store/ui";
import { useCurrentUser, useNow, usePermissions } from "@/lib/hooks";
import type { ModuleKey } from "@/lib/data/settings";
import { actionCentre, dashboardMetrics, monthlySeries, pipelineStages, projectAttention, projectFinance, sourcingSavings, spendByCategory } from "@/lib/engines/metrics";
import { compareOffers, today } from "@/lib/engines/sourcing";
import { Button, NativeSelect, Progress } from "@/components/ui/primitives";
import { ActivityTimeline, Badge, Kpi, PageHeader, PriorityBadge, StatusBadge } from "@/components/shared";
import { Donut, GroupedBars, HBarList, SERIES, SimpleBars } from "@/components/charts";
import { Panel } from "@/components/record";
import { cn, fmtDate, fmtDateTime, randCompact } from "@/lib/utils";

const FOCUS: Record<string, string> = { director: "Business overview", admin: "Enquiries, bookings and follow-ups", procurement: "Sourcing, orders and deliveries", qs: "Estimates and supplier pricing", engineer: "Site visits and assessments", pm: "Projects, deliveries and tasks" };

export default function DashboardPage() {
  const s = useApp(), router = useRouter(), now = useNow(), user = useCurrentUser(), { can, viewFinance, role } = usePermissions();
  const m = useMemo(() => dashboardMetrics(s), [s]), months = useMemo(() => monthlySeries(s), [s]);
  const savings = useMemo(() => sourcingSavings(s).filter((x) => x.saving > 0).sort((a, b) => b.saving - a.saving).slice(0, 5), [s]);
  const actions = actionCentre(s).filter((a) => can(a.module as ModuleKey));
  const [mat, setMat] = useState("mat-cem-425n");
  const material = s.materials.find((x) => x.id === mat);
  const pricing = useMemo(() => material ? compareOffers(s, [{ id: "d", materialId: mat, description: "", spec: "", qty: 1, unit: material.unit }], "Pretoria").filter((r) => r.meetsSpec).map((r) => ({ name: r.supplier.name, value: r.offer.price, sub: `${r.offer.leadDays} d` })).sort((a, b) => a.value - b.value) : [], [s, mat, material]);
  const active = s.projects.filter((p) => p.status !== "Completed");
  const fin = active.map((p) => ({ p, f: projectFinance(p) }));
  const mine = s.tasks.filter((t) => t.assigneeId === user?.id && t.status !== "Done").sort((a, b) => a.due.localeCompare(b.due)).slice(0, 6);
  const visits = s.visits.filter((v) => ["Scheduled", "Approved"].includes(v.status) && v.start.slice(0, 10) >= today()).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 5);
  const h = now.getHours();
  const kpis: [ModuleKey, React.ReactElement][] = [
    ["enquiries", <Kpi key="a" label="New enquiries" value={m.newEnquiries} sub={`${m.openEnquiries} open`} href="/enquiries?status=New" icon={Inbox} testId="kpi-enquiries" />],
    ["sourcing", <Kpi key="b" label="Active sourcing requests" value={m.activeSourcing} sub="In progress" href="/sourcing?tab=requests" icon={PackageSearch} testId="kpi-sourcing" />],
    ["sourcing", <Kpi key="c" label="Supplier quotations to review" value={m.supplierQuotesToReview} sub="Awaiting review" href="/sourcing?tab=quotes" icon={ReceiptText} tone={m.supplierQuotesToReview ? "warn" : undefined} />],
    ["sourcing", <Kpi key="d" label="Potential savings" value={randCompact(m.potentialSavings)} sub="Against average suitable offer" href="/reports?tab=sourcing" icon={PiggyBank} tone="good" testId="kpi-savings" />],
    ["procurement", <Kpi key="e" label="Outstanding purchase orders" value={m.outstandingOrders} sub={`${randCompact(m.outstandingOrderValue)} not yet received`} href="/procurement?tab=orders&view=open" icon={Truck} />],
    ["procurement", <Kpi key="f" label="Estimated procurement expenditure" value={randCompact(m.procurementCommitted)} sub="Open requests and orders" href="/procurement?tab=spend" icon={ShoppingCart} />],
    ["site-visits", <Kpi key="g" label="Upcoming site visits" value={m.upcomingVisits} sub="Scheduled or approved" href="/site-visits" icon={MapPin} />],
    ["site-visits", <Kpi key="h" label="Visits awaiting payment" value={m.visitsAwaitingPayment} sub="Fee not yet received" href="/site-visits?payment=pending" icon={Banknote} tone={m.visitsAwaitingPayment ? "warn" : undefined} />],
    ["quotations", <Kpi key="i" label="Estimates in progress" value={m.estimatesInProgress} sub="Draft" href="/quotations?status=Draft" icon={ClipboardList} />],
    ["quotations", <Kpi key="j" label="Quotations awaiting approval" value={m.awaitingApproval} sub="Internal approval" href="/quotations?status=Awaiting%20approval" icon={FileCheck2} tone={m.awaitingApproval ? "warn" : undefined} />],
    ["quotations", <Kpi key="k" label="Outstanding quotations" value={m.outstandingQuotes} sub={viewFinance ? `${randCompact(m.outstandingValue)} with customers` : "With customers"} href="/quotations?status=Sent" icon={FileText} />],
    ["projects", <Kpi key="l" label="Active projects" value={m.activeProjects} sub={viewFinance ? `${randCompact(m.confirmedValue)} confirmed value` : "Under way"} href="/projects" icon={FolderKanban} testId="kpi-projects" />],
    ["projects", <Kpi key="m" label="Projects needing attention" value={m.attention} sub="Cost, time or delivery" href="/projects?view=attention" icon={AlertTriangle} tone={m.attention ? "bad" : undefined} />],
    ...(viewFinance ? [["quotations", <Kpi key="n" label="Pipeline value" value={randCompact(m.pipelineValue)} sub="Draft to sent, excl. VAT" href="/reports?tab=sales" icon={Wallet} />] as [ModuleKey, React.ReactElement]] : []),
  ];
  return (
    <div className="space-y-5" data-testid="dashboard">
      <PageHeader title={`${h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"}, ${user?.name.split(" ")[0]}`} description={`${now.toLocaleDateString("en-ZA", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })} · ${FOCUS[role]}`} className="mb-0" actions={<>
        {can("enquiries") && <Button variant="outline" size="sm" onClick={() => openModal("enquiry")}><Plus /> New enquiry</Button>}
        {can("sourcing") && <Button size="sm" asChild><Link href="/sourcing"><PackageSearch /> Source materials</Link></Button>}</>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-7" data-testid="kpis">{kpis.filter(([k]) => can(k)).map(([, k]) => k)}</div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Action Centre" sub="Items that need a decision" flush id="action-centre"><ul className="divide-y divide-border">{actions.map((a) => <li key={a.label}><Link href={a.href} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-50"><span className={cn("tabular flex size-7 shrink-0 items-center justify-center rounded-md text-xs font-semibold", a.count ? "bg-accent-brand/10 text-accent-brand" : "bg-slate-100 text-slate-400")}>{a.count}</span><span className="flex-1 text-slate-800">{a.label}</span><ArrowRight className="size-3.5 text-slate-400" /></Link></li>)}</ul></Panel>
        {can("sourcing") || can("catalogue") ? <Panel title="Supplier pricing comparison" sub={material ? `Unit price per ${material.unit}, offers that meet ${material.spec}` : ""} action={<NativeSelect value={mat} onChange={(e) => setMat(e.target.value)} className="h-8 w-44 text-xs" aria-label="Material">{s.materials.filter((x) => !x.archived).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</NativeSelect>}>{pricing.length ? <HBarList data={pricing.slice(0, 7)} money color={SERIES[1]} onSelect={(n) => router.push(`/suppliers/${s.suppliers.find((x) => x.name === n)?.id}`)} /> : <p className="py-6 text-center text-sm text-muted">No suitable offers recorded</p>}</Panel>
          : <Panel title="Upcoming site visits" flush><ul className="divide-y divide-border">{visits.map((v) => <li key={v.id}><Link href={can("site-visits") ? `/site-visits/${v.id}` : "/dashboard"} className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50"><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{s.customers.find((c) => c.id === v.customerId)?.name}</span><span className="block text-xs text-muted">{fmtDateTime(v.start)} · {v.town}</span></span><StatusBadge status={v.payment} /></Link></li>)}</ul></Panel>}
        {can("sourcing") ? <Panel title="Savings opportunities" sub="Average suitable landed cost less the best option">{savings.length ? <HBarList data={savings.map((x) => ({ name: x.request.title, value: x.saving, sub: x.request.ref }))} money color={SERIES[3]} onSelect={(n) => router.push(`/sourcing/${savings.find((x) => x.request.title === n)?.request.id}`)} /> : <p className="text-sm text-muted">No open savings.</p>}</Panel>
          : <Panel title="Quotation pipeline"><SimpleBars data={pipelineStages(s).map((x) => ({ name: x.name, Quotations: x.count }))} dataKey="Quotations" height={220} /></Panel>}
      </div>
      {viewFinance && <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Monthly project revenue and costs" sub="Progress claims and recorded costs, excluding VAT" className="xl:col-span-2"><GroupedBars money data={months.map((x) => ({ name: x.label, revenue: x.revenue, spend: x.spend }))} series={[{ key: "revenue", label: "Revenue claimed", color: SERIES[0] }, { key: "spend", label: "Costs recorded", color: SERIES[1] }]} /></Panel>
        <Panel title="Pipeline value" sub="Quotation value by status, excluding VAT"><HBarList data={pipelineStages(s).map((x) => ({ name: x.name, value: x.value, sub: `(${x.count})` }))} money onSelect={(n) => router.push(`/quotations?status=${encodeURIComponent(n)}`)} /><p className="mt-4 border-t border-border pt-3 text-sm text-slate-700">Quotation conversion <span className="tabular float-right font-semibold">{m.conversion}%</span></p><div className="mt-2"><Progress value={m.conversion} /></div></Panel>
      </div>}
      <div className="grid gap-4 xl:grid-cols-3">
        {(can("procurement") || viewFinance) && <Panel title="Material expenditure by category" sub="Ordered value, excluding delivery"><Donut money height={150} data={(() => { const c = spendByCategory(s); const top = c.slice(0, 5), rest = c.slice(5).reduce((a, x) => a + x.value, 0); return rest ? [...top, { name: "Other categories", value: rest }] : top; })()} /></Panel>}
        {viewFinance ? <><Panel title="Estimated and actual material costs" sub="Active projects. Select a project to open it."><GroupedBars money height={200} data={fin.slice(0, 6).map(({ p, f }) => ({ name: p.ref.slice(-3), id: p.id, budget: f.materials.budget, actual: f.materials.actual }))} series={[{ key: "budget", label: "Estimated", color: "#94a3b8" }, { key: "actual", label: "Actual", color: SERIES[0] }]} onSelect={(r) => router.push(`/projects/${r.id}`)} /></Panel>
          <Panel title="Project profitability" sub="Forecast margin on contract value"><ul className="space-y-2.5">{[...fin].sort((a, b) => a.f.marginPct - b.f.marginPct).slice(0, 7).map(({ p, f }) => <li key={p.id}><Link href={`/projects/${p.id}`} className="flex items-center gap-2 text-xs hover:text-slate-900"><span className="min-w-0 flex-1 truncate text-slate-700">{p.name}</span><span className="tabular text-muted">{randCompact(f.profit)}</span><Badge tone={f.marginPct < 5 ? "red" : f.marginPct < 12 ? "amber" : "green"}>{f.marginPct}%</Badge></Link></li>)}</ul></Panel></>
          : can("projects") && <Panel title="Projects needing attention" flush className="xl:col-span-2"><ul className="divide-y divide-border">{active.filter((p) => projectAttention(p, s).length).slice(0, 6).map((p) => <li key={p.id}><Link href={`/projects/${p.id}`} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm hover:bg-slate-50"><span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>{projectAttention(p, s).map((x) => <Badge key={x} tone="amber">{x}</Badge>)}</Link></li>)}</ul></Panel>}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="My tasks" flush action={<Button size="xs" variant="ghost" asChild><Link href="/tasks">All tasks</Link></Button>}>{mine.length ? <ul className="divide-y divide-border">{mine.map((t) => <li key={t.id}><button onClick={() => openModal("task", t.id)} className="flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left hover:bg-slate-50"><span className="min-w-0 flex-1 truncate text-sm">{t.title}</span><PriorityBadge priority={t.priority} /><span className={cn("tabular text-xs", t.due < today() ? "font-medium text-red-600" : "text-muted")}>{fmtDate(t.due)}</span></button></li>)}</ul> : <p className="py-8 text-center text-sm text-muted">No open tasks assigned to you</p>}</Panel>
        <Panel title="Recent activity"><ActivityTimeline items={s.activities} limit={7} /></Panel>
      </div>
    </div>
  );
}
