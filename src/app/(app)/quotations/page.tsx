"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { useApp } from "@/lib/store";
import { usePermissions } from "@/lib/hooks";
import { quoteTotals } from "@/lib/engines/costing";
import { dashboardMetrics } from "@/lib/engines/metrics";
import { QUOTE_STATUSES } from "@/lib/types";
import { DataTable, Two } from "@/components/data-table";
import { Button } from "@/components/ui/primitives";
import { Kpi, PageHeader, StatusBadge } from "@/components/shared";
import { cn, fmtDate, rand, randCompact } from "@/lib/utils";

export default function QuotationsPage() {
  const s = useApp(), sp = useSearchParams(), { editQuotes, viewFinance } = usePermissions(), m = dashboardMetrics(s), cust = (id: string) => { const c = s.customers.find((x) => x.id === id); return c?.company || c?.name || ""; }, t = new Date().toISOString().slice(0, 10);
  return <div className="space-y-4"><PageHeader className="mb-4" title="Estimates & Quotations" description="Estimates, approvals and customer quotations" actions={editQuotes && <Button size="sm" asChild><Link href="/quotations/new" data-testid="new-quote"><Plus /> New estimate</Link></Button>} />
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Kpi label="Estimates in progress" value={m.estimatesInProgress} href="/quotations?status=Draft" /><Kpi label="Awaiting approval" value={m.awaitingApproval} tone={m.awaitingApproval ? "warn" : undefined} href="/quotations?status=Awaiting%20approval" /><Kpi label="With customers" value={m.outstandingQuotes} sub={viewFinance ? randCompact(m.outstandingValue) : undefined} href="/quotations?status=Sent" /><Kpi label="Conversion" value={`${m.conversion}%`} sub="Accepted of decided quotations" /></div>
    <DataTable key={sp.get("status")} rows={s.quotations} testId="quotations-table" href={(q) => `/quotations/${q.id}`} exportName="quotations" defaultSort={{ key: "d", desc: true }} initial={{ status: sp.get("status") ?? undefined }} search={(q) => `${q.ref} ${q.title} ${cust(q.customerId)} ${q.town}`} searchPlaceholder="Search quotations" filters={[{ key: "status", label: "Status", options: [...QUOTE_STATUSES], get: (q) => q.status }]} columns={[{ key: "t", header: "Quotation", cell: (q) => <Two a={q.title} b={`${q.ref} rev ${q.revision}`} />, sort: (q) => q.title, csv: (q) => `${q.ref} ${q.title}` }, { key: "c", header: "Customer", cell: (q) => cust(q.customerId), sort: (q) => cust(q.customerId), csv: (q) => cust(q.customerId) }, { key: "d", header: "Created", cell: (q) => <span className="whitespace-nowrap">{fmtDate(q.createdAt)}</span>, sort: (q) => q.createdAt, csv: (q) => q.createdAt.slice(0, 10) }, { key: "v", header: "Valid until", cell: (q) => <span className={cn(q.validUntil < t && ["Sent", "Approved"].includes(q.status) && "text-red-600")}>{fmtDate(q.validUntil)}</span>, sort: (q) => q.validUntil, csv: (q) => q.validUntil }, { key: "n", header: "Total incl. VAT", right: true, cell: (q) => rand(quoteTotals(q).total), sort: (q) => quoteTotals(q).total, csv: (q) => quoteTotals(q).total }, ...(viewFinance ? [{ key: "m", header: "Margin", right: true, cell: (q: (typeof s.quotations)[number]) => `${quoteTotals(q).marginPct}%`, sort: (q: (typeof s.quotations)[number]) => quoteTotals(q).marginPct, csv: (q: (typeof s.quotations)[number]) => quoteTotals(q).marginPct }] : []), { key: "s", header: "Status", cell: (q) => <StatusBadge status={q.status} />, sort: (q) => QUOTE_STATUSES.indexOf(q.status), csv: (q) => q.status }]} /></div>;
}
