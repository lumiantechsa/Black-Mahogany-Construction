"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, Plus, Sparkles, Upload } from "lucide-react";
import { toast } from "sonner";
import type { DocRecord, EntityType, ID } from "@/lib/types";
import { useApp } from "@/lib/store";
import { openModal } from "@/lib/store/ui";
import { aiErrorMessage } from "@/lib/ai/client";
import { Button, Card, CardContent, CardHeader, CardTitle, Textarea, type ButtonProps } from "@/components/ui/primitives";
import { ActivityTimeline, DemoTag, EmptyState, SourceLabel, StatusBadge } from "@/components/shared";
import { DocViewer } from "@/components/doc-viewer";
import { cn, fmtDate, fmtDateTime, fmtRelative } from "@/lib/utils";

/** Tab state kept in the address, so links and the presenter guide can open a specific tab. */
export function useTab(def: string, name = "tab"): [string, (v: string) => void] {
  const sp = useSearchParams(), path = usePathname();
  return [sp.get(name) ?? def, (v) => { const q = new URLSearchParams(sp.toString()); q.set(name, v); window.history.replaceState(null, "", `${path}?${q}`); }];
}

/** Runs an AI request with loading and error state. */
export function useAIAction() {
  const [busy, setBusy] = React.useState(false), [error, setError] = React.useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>, ok?: string) => { setBusy(true); setError(null); try { await fn(); if (ok) toast.success(ok); return true; } catch (e) { const m = aiErrorMessage(e); setError(m); toast.error(m); return false; } finally { setBusy(false); } };
  return { busy, error, run };
}
export function AIButton({ busy, children, ...p }: ButtonProps & { busy: boolean }) { return <Button variant="accent" size="sm" {...p} disabled={busy || p.disabled}>{busy ? <Loader2 className="animate-spin" /> : <Sparkles />} {children}</Button>; }
export const AIFail = ({ error }: { error: string | null }) => error ? <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert" data-testid="ai-error">{error}</p> : null;
export const Working = ({ children }: { children: React.ReactNode }) => <p className="flex items-center gap-2 text-sm text-muted" role="status"><Loader2 className="size-4 animate-spin" /> {children}</p>;

export function Panel({ title, sub, action, children, className, flush, id }: { title: React.ReactNode; sub?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string; flush?: boolean; id?: string }) {
  return <Card className={cn("min-w-0", className)} data-testid={id}><CardHeader className="flex-wrap"><div className="min-w-0"><CardTitle className="flex flex-wrap items-center gap-2">{title}</CardTitle>{sub && <p className="text-xs text-muted">{sub}</p>}</div>{action && <div className="flex flex-wrap items-center gap-2">{action}</div>}</CardHeader>{flush ? children : <CardContent>{children}</CardContent>}</Card>;
}
export function RecordHeader({ back, title, badges, meta, actions }: { back: { href: string; label: string }; title: string; badges?: React.ReactNode; meta?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <Link href={back.href} className="inline-flex items-center gap-1 text-xs text-muted hover:text-slate-800"><ArrowLeft className="size-3.5" /> {back.label}</Link>
        <div className="mt-1 flex flex-wrap items-center gap-2"><h1 className="text-xl font-semibold tracking-tight text-slate-900" data-testid="record-title">{title}</h1>{badges}</div>
        {meta && <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">{meta}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
export const NotFound = ({ label, href }: { label: string; href: string }) => <EmptyState title={`This ${label} was not found`} description="It may have been removed when the demonstration was reset." action={<Button asChild variant="outline" size="sm"><Link href={href}>Back to the list</Link></Button>} className="py-24" />;

export function RelatedList({ items, empty = "None yet" }: { items: { href: string; label: string; meta?: string; status?: string }[]; empty?: string }) {
  if (!items.length) return <p className="px-4 py-5 text-center text-xs text-muted">{empty}</p>;
  return <ul className="divide-y divide-border">{items.map((i) => <li key={i.href}><Link href={i.href} className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50"><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-slate-800">{i.label}</span>{i.meta && <span className="block truncate text-xs text-muted">{i.meta}</span>}</span>{i.status && <StatusBadge status={i.status} />}</Link></li>)}</ul>;
}
export function NotesPanel({ c, id, title = "Internal notes" }: { c: "customers" | "enquiries" | "suppliers"; id: ID; title?: string }) {
  const s = useApp(), row = (s[c] as { id: ID; notes: { id: ID; at: string; byId: ID; text: string }[] }[]).find((x) => x.id === id);
  const [t, setT] = React.useState("");
  return <Panel title={title}><Textarea rows={2} value={t} onChange={(e) => setT(e.target.value)} placeholder="Add an internal note" aria-label="Internal note" data-testid="note" /><div className="mt-2 flex justify-end"><Button size="xs" disabled={!t.trim()} onClick={() => { s.addNote(c, id, t.trim()); setT(""); toast.success("Note added"); }}>Add note</Button></div><ul className="mt-2 space-y-3">{row?.notes.map((n) => <li key={n.id} className="border-t border-border pt-2 text-sm"><p className="whitespace-pre-line text-slate-800">{n.text}</p><p className="mt-0.5 text-[11px] text-muted">{s.employees.find((e) => e.id === n.byId)?.name} · {fmtRelative(n.at)}</p></li>)}</ul></Panel>;
}
export function DocsPanel({ ids, link, category }: { ids: (ID | undefined)[]; link?: { type: EntityType; id: ID }; category?: string }) {
  const s = useApp(), [open, setOpen] = React.useState<DocRecord | null>(null);
  const docs = s.documents.filter((d) => d.refs.some((r) => ids.includes(r.id)));
  return <Panel title={`Documents (${docs.length})`} flush action={link && <Button size="xs" variant="outline" onClick={() => openModal("document", undefined, { refType: link.type, refId: link.id, category })}><Upload /> Upload</Button>}>{docs.length ? <ul className="divide-y divide-border">{docs.map((d) => <li key={d.id}><button onClick={() => setOpen(d)} className="flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left hover:bg-slate-50"><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-slate-800">{d.name}</span><span className="block text-xs text-muted">{d.category} · {fmtDate(d.at)}</span></span>{d.sample && <DemoTag>Sample</DemoTag>}</button></li>)}</ul> : <p className="px-4 py-5 text-center text-xs text-muted">No documents linked</p>}<DocViewer doc={open} onClose={() => setOpen(null)} /></Panel>;
}
export function CommsPanel({ ids, compose }: { ids: (ID | undefined)[]; compose?: Record<string, string | undefined> }) {
  const s = useApp(); const rows = s.communications.filter((c) => ids.includes(c.party.id) || c.refs.some((r) => ids.includes(r.id)));
  return <Panel title={`Communications (${rows.length})`} flush action={compose && <Button size="xs" variant="outline" onClick={() => openModal("message", undefined, compose)}><Plus /> New message</Button>}>{rows.length ? <ul className="max-h-[420px] divide-y divide-border overflow-y-auto scrollbar-thin">{rows.map((c) => <li key={c.id} className="px-4 py-3"><div className="flex flex-wrap items-center gap-2 text-xs"><SourceLabel source={c.channel} /><span className="text-muted">{c.direction === "in" ? "Received" : "Sent"} · {fmtDateTime(c.at)}</span><DemoTag /></div><p className="mt-1 text-sm font-medium text-slate-800">{c.subject}</p><p className="mt-0.5 line-clamp-4 whitespace-pre-line text-sm text-slate-600">{c.body}</p></li>)}</ul> : <p className="px-4 py-5 text-center text-xs text-muted">No messages yet</p>}</Panel>;
}
export function HistoryPanel({ ids, limit = 25, title = "Activity" }: { ids: (ID | undefined)[]; limit?: number; title?: string }) {
  const s = useApp(); return <Panel title={title}><ActivityTimeline items={s.activities.filter((a) => a.refs.some((r) => ids.includes(r.id)))} limit={limit} /></Panel>;
}
/** Horizontal stage tracker. */
export function Stages({ stages, current, className }: { stages: readonly string[]; current: number; className?: string }) {
  return <ol className={cn("flex gap-1 overflow-x-auto pb-1 scrollbar-thin", className)} data-testid="stages">{stages.map((x, i) => <li key={x} className="min-w-[96px] flex-1" aria-current={i === current ? "step" : undefined}><div className={cn("h-1.5 rounded-full", i < current ? "bg-emerald-500" : i === current ? "bg-accent-brand" : "bg-slate-200")} /><p className={cn("mt-1.5 text-[11px] leading-tight", i === current ? "font-semibold text-slate-900" : i < current ? "text-slate-600" : "text-slate-400")}>{x}</p></li>)}</ol>;
}
