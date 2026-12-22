"use client";
import { use, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, Check, ListChecks, MailPlus, MapPin, PackageSearch, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { openModal } from "@/lib/store/ui";
import { usePermissions } from "@/lib/hooks";
import { analyseEnquiry } from "@/lib/ai/actions";
import { ENQUIRY_STATUSES, type Enquiry } from "@/lib/types";
import { AIButton, AIFail, CommsPanel, DocsPanel, HistoryPanel, NotesPanel, NotFound, Panel, RecordHeader, RelatedList, Working, useAIAction } from "@/components/record";
import { Button, NativeSelect } from "@/components/ui/primitives";
import { AIBadge, Badge, Bullets, DemoTag, EmployeeAvatar, InfoRow, PriorityBadge, SectionTitle, SourceLabel, StatusBadge } from "@/components/shared";
import { fmtDateTime, rand } from "@/lib/utils";

export default function EnquiryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params), s = useApp(), router = useRouter(), { can } = usePermissions(), ai = useAIAction();
  const e = s.enquiries.find((x) => x.id === id);
  const unread = e?.unread, patch = s.patch;
  useEffect(() => { if (unread) patch("enquiries", id, { unread: false }); }, [unread, id, patch]);
  if (!e) return <NotFound label="enquiry" href="/enquiries" />;
  const c = s.customers.find((x) => x.id === e.customerId)!, a = e.analysis, visit = s.visits.find((v) => v.enquiryId === id && v.status !== "Cancelled"), quote = s.quotations.find((q) => q.enquiryId === id), src = s.sourcing.filter((r) => r.enquiryId === id), project = s.projects.find((p) => quote && p.quotationId === quote.id);
  const ctx = { partyType: "customer", partyId: c.id, refType: "enquiry", refId: id };
  return <div className="space-y-4">
    <RecordHeader back={{ href: "/enquiries", label: "Enquiries" }} title={e.title} badges={<><StatusBadge status={e.status} /><PriorityBadge priority={e.priority} />{e.archived && <Badge>Archived</Badge>}</>} meta={<><span>{e.ref}</span><Link href={`/customers/${c.id}`} className="hover:underline">{c.name}{c.company && `, ${c.company}`}</Link><span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{e.address || e.town}</span></>} actions={<>
      <NativeSelect className="h-8 w-44 text-xs" aria-label="Enquiry status" value={e.status} onChange={(ev) => { s.patch("enquiries", id, { status: ev.target.value as Enquiry["status"] }, `Enquiry status changed to ${ev.target.value}`, "status"); toast.success("Status updated"); }}>{ENQUIRY_STATUSES.map((x) => <option key={x}>{x}</option>)}</NativeSelect>
      <Button size="sm" variant="outline" onClick={() => openModal("enquiry", id)}><Pencil /> Edit</Button>
      <Button size="sm" variant="outline" onClick={() => { s.patch("enquiries", id, { archived: !e.archived }, e.archived ? "Enquiry restored" : "Enquiry archived"); toast.success(e.archived ? "Enquiry restored" : "Enquiry archived"); }}><Archive /> {e.archived ? "Restore" : "Archive"}</Button>
      {visit ? can("site-visits") && <Button size="sm" asChild><Link href={`/site-visits/${visit.id}`}><MapPin /> Open site visit</Link></Button> : <Button size="sm" onClick={() => openModal("visit", undefined, { enquiryId: id })} data-testid="schedule-visit"><MapPin /> Schedule site visit</Button>}</>} />
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-4">
        <Panel title="Customer request" action={<span className="flex items-center gap-2 text-xs"><SourceLabel source={e.source} />{e.source !== "Manual" && <DemoTag />}</span>}><p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{e.description}</p></Panel>
        <Panel id="analysis" title={<>AI enquiry analysis <AIBadge model={a?.model} /></>} action={<AIButton busy={ai.busy} onClick={() => ai.run(() => analyseEnquiry(id), "Analysis ready for review")} data-testid="run-analysis">{a ? "Run again" : "Run AI analysis"}</AIButton>}>
          <div className="space-y-4"><AIFail error={ai.error} />{ai.busy && <Working>Reading the enquiry and identifying missing information</Working>}
            {!a && !ai.busy && <p className="text-sm text-muted">Summarises the request, lists missing information, and drafts a reply for approval.</p>}
            {a && <><p className="text-sm leading-relaxed text-slate-800" data-testid="analysis-summary">{a.summary}</p>
              <div className="grid gap-4 md:grid-cols-2"><div><SectionTitle>Project requirements</SectionTitle><Bullets items={a.requirements} /></div><div><SectionTitle>Missing information</SectionTitle><Bullets items={a.missing} /></div><div><SectionTitle>Questions for the customer</SectionTitle><Bullets items={a.questions} /></div><div><SectionTitle>Recommended next steps</SectionTitle><Bullets items={a.nextSteps} /></div></div>
              <div className="rounded-md border border-border bg-slate-50 p-3 text-sm"><p className="font-medium text-slate-900">{a.furtherAssessment}</p><p className="mt-0.5 text-slate-600">{a.assessmentReason}</p></div>
              <div><SectionTitle action={<Button size="xs" variant="outline" data-testid="use-reply" onClick={() => openModal("message", undefined, { ...ctx, subject: `Your enquiry: ${e.title}`, body: a.draftResponse, purpose: "Reply to the enquiry and request the missing information", markInfo: e.status === "Under review" ? id : undefined })}><MailPlus /> Review and send</Button>}>Draft response</SectionTitle><p className="whitespace-pre-line rounded-md border border-border p-3 text-sm leading-relaxed text-slate-700">{a.draftResponse}</p></div>
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">{a.review === "Pending" ? <><span className="mr-auto text-xs text-muted">Check the analysis before it is used.</span><Button size="sm" variant="outline" onClick={() => s.reviewAnalysis(id, "Dismissed")}><X /> Dismiss</Button><Button size="sm" variant="success" onClick={() => { s.reviewAnalysis(id, "Approved"); toast.success("Recommendations approved", { description: useApp.getState().enquiries.find((x) => x.id === id)?.nextAction }); }} data-testid="approve-analysis"><Check /> Approve recommendations</Button></> : <span className="flex items-center gap-2 text-xs text-muted">Reviewed: <StatusBadge status={a.review === "Approved" ? "Approved" : "Declined"} /></span>}</div></>}
          </div></Panel>
        <CommsPanel ids={[id]} compose={ctx} />
        <HistoryPanel ids={[id]} />
      </div>
      <div className="space-y-4">
        <Panel title="Details"><InfoRow label="Next action" value={<span className="font-medium">{e.nextAction}</span>} /><InfoRow label="Project type" value={e.projectType} /><InfoRow label="Budget" value={e.budget ? rand(e.budget) : "Not provided"} /><InfoRow label="Timeframe" value={e.timeframe ?? "Not provided"} /><InfoRow label="Received" value={fmtDateTime(e.receivedAt)} /><InfoRow label="Assigned" value={<EmployeeAvatar id={e.assignedId} withName />} /><InfoRow label="Telephone" value={c.phone || "Not provided"} /><InfoRow label="Email" value={c.email || "Not provided"} />
          <Button size="sm" variant="outline" className="mt-2 w-full" onClick={() => openModal("task", undefined, { refType: "enquiry", refId: id, title: `Follow up: ${e.title}`, type: "Task" })}><ListChecks /> Create task</Button></Panel>
        <Panel title="Linked records" flush action={can("sourcing") && <Button size="xs" variant="outline" onClick={() => router.push(`/sourcing/new?enquiry=${id}`)}><PackageSearch /> Source materials</Button>}><RelatedList empty="No linked records yet" items={[...(visit ? [{ href: `/site-visits/${visit.id}`, label: `Site visit ${visit.ref}`, meta: fmtDateTime(visit.start), status: visit.status }] : []), ...src.map((r) => ({ href: `/sourcing/${r.id}`, label: r.title, meta: r.ref, status: r.status })), ...(quote ? [{ href: `/quotations/${quote.id}`, label: `Quotation ${quote.ref}`, meta: quote.title, status: quote.status }] : []), ...(project ? [{ href: `/projects/${project.id}`, label: project.name, meta: project.ref, status: project.status }] : [])]} /></Panel>
        <DocsPanel ids={[id]} link={{ type: "enquiry", id }} /><NotesPanel c="enquiries" id={id} />
      </div></div></div>;
}
