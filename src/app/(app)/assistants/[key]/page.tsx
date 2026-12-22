"use client";
import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bot, Check, Copy, Database, Eraser, ListPlus, Loader2, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { usePermissions } from "@/lib/hooks";
import { askAssistant } from "@/lib/ai/actions";
import { aiErrorMessage } from "@/lib/ai/client";
import { ASSISTANTS } from "@/lib/data/assistants";
import { DEMO_USERS, ROLE_LABEL } from "@/lib/data/settings";
import { TOWN_NAMES } from "@/lib/data/reference";
import type { AssistantKey } from "@/lib/types";
import { NotFound, Panel, RecordHeader } from "@/components/record";
import { Button, Card, Field, NativeSelect, Textarea } from "@/components/ui/primitives";
import { AIBadge, EmptyState } from "@/components/shared";
import { cn } from "@/lib/utils";

export default function AssistantPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = use(params), a = ASSISTANTS[key as AssistantKey], { can } = usePermissions();
  if (!a) return <NotFound label="assistant" href="/assistants" />;
  if (!can(a.module)) return <EmptyState title={`${a.name} is not available to this role`} className="py-24" />;
  return <Chat key={key} k={key as AssistantKey} />;
}
function Chat({ k }: { k: AssistantKey }) {
  const a = ASSISTANTS[k], s = useApp(), msgs = s.chats[k], [text, setText] = useState(""), [busy, setBusy] = useState(false), [town, setTown] = useState("Midrand"), end = useRef<HTMLDivElement>(null), user = s.employees.find((e) => e.id === s.session.userId);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [msgs.length, busy]);
  const ask = async (q: string) => { const t = q.trim(); if (!t || busy) return; setText(""); setBusy(true); try { await askAssistant(k, t.slice(0, 4000), town); } catch (e) { s.addChat(k, { role: "assistant", text: aiErrorMessage(e), error: true }); } setBusy(false); };
  return <div className="space-y-4"><RecordHeader back={{ href: "/assistants", label: "AI Assistants" }} title={a.name} badges={<AIBadge />} meta={<span>{a.purpose}</span>} actions={<Button size="sm" variant="outline" disabled={!msgs.length || busy} onClick={() => { s.clearChat(k); toast.success("Conversation cleared"); }}><Eraser /> Clear conversation</Button>} />
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]"><Card className="flex h-[calc(100vh-200px)] min-h-[480px] flex-col"><div className="flex-1 space-y-4 overflow-y-auto p-5 scrollbar-thin" data-testid="assistant-thread">
      {!msgs.length && <div className="mx-auto max-w-xl py-6 text-center"><span className="mx-auto flex size-11 items-center justify-center rounded-lg bg-brand text-white"><Bot className="size-5" /></span><h2 className="mt-3 text-lg font-semibold">Good day, {user?.name.split(" ")[0]}. How can I help?</h2><div className="mt-5 grid gap-2 sm:grid-cols-2">{a.prompts.map((p) => <button key={p} onClick={() => ask(p)} className="cursor-pointer rounded-md border border-border bg-white px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50" data-testid="suggested-question">{p}</button>)}</div></div>}
      {msgs.map((m, i) => m.role === "user" ? <div key={m.id} className="flex justify-end"><p className="max-w-[80%] whitespace-pre-line rounded-lg bg-brand px-3.5 py-2 text-sm text-white">{m.text}</p></div> : <div key={m.id} className="flex gap-3" data-testid="assistant-answer"><span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-brand"><Sparkles className="size-3.5" /></span><div className="min-w-0 max-w-[88%] space-y-2"><p className={cn("whitespace-pre-line text-sm leading-relaxed", m.error ? "rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-800" : "text-slate-800")} data-testid={m.error ? "assistant-error" : undefined}>{m.text}</p>
        {(m.links?.length ?? 0) > 0 && <div className="overflow-hidden rounded-md border border-border">{m.links!.map((l) => <Link key={l.href} href={l.href} className="flex items-center gap-2 border-b border-border bg-white px-3 py-2 text-sm last:border-0 hover:bg-slate-50"><span className="min-w-0 flex-1 truncate font-medium">{l.label}</span>{l.meta && <span className="truncate text-[11px] text-muted">{l.meta}</span>}<ArrowRight className="size-3.5 shrink-0 text-slate-400" /></Link>)}</div>}
        {(m.proposals?.length ?? 0) > 0 && <div className="rounded-md border border-border"><p className="border-b border-border bg-slate-50 px-3 py-1.5 text-xs font-medium">Suggested tasks. Nothing is created until you confirm.</p>{m.proposals!.map((p, j) => <div key={j} className="flex items-center gap-2 border-b border-border px-3 py-2 text-sm last:border-0"><span className="min-w-0 flex-1"><span className="block font-medium">{p.title}</span><span className="text-xs text-muted">{ROLE_LABEL[p.role] ?? "Unassigned"}, due in {p.dueInDays} days, {p.priority}</span></span>{p.created ? <span className="flex items-center gap-1 text-xs text-emerald-700"><Check className="size-3.5" /> Created</span> : <Button size="xs" variant="outline" onClick={() => { const d = new Date(); d.setDate(d.getDate() + p.dueInDays); s.createTask({ title: p.title, type: p.type, assigneeId: DEMO_USERS[p.role] ?? s.session.userId, due: d.toISOString().slice(0, 10), priority: p.priority, notes: p.notes }); s.proposalCreated(k, m.id, j); toast.success("Task created"); }}><ListPlus /> Create task</Button>}</div>)}</div>}
        {!m.error && <p className="flex flex-wrap items-center gap-2 text-[11px] text-muted">{m.basis && <span className="inline-flex items-center gap-1"><Database className="size-3" /> Based on {m.basis}</span>}<AIBadge model={m.model} /><button className="inline-flex cursor-pointer items-center gap-1 hover:text-slate-800" onClick={() => navigator.clipboard.writeText(m.text).then(() => toast.success("Copied"), () => toast.error("Copying is blocked by this browser."))}><Copy className="size-3" /> Copy</button></p>}
        {i === msgs.length - 1 && (m.followUps?.length ?? 0) > 0 && <div className="flex flex-wrap gap-1.5">{m.followUps!.map((f) => <button key={f} onClick={() => ask(f)} className="cursor-pointer rounded-full border border-border bg-white px-2.5 py-1 text-xs hover:bg-slate-50">{f}</button>)}</div>}</div></div>)}
      {busy && <p className="flex items-center gap-2 text-sm text-muted" role="status"><Loader2 className="size-4 animate-spin" /> Reading your records</p>}<div ref={end} /></div>
      <form className="flex items-end gap-2 border-t border-border p-3" onSubmit={(e) => { e.preventDefault(); void ask(text); }}><Textarea rows={2} value={text} maxLength={4000} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void ask(text); } }} placeholder="Ask a question" aria-label="Question" data-testid="assistant-input" /><Button type="submit" variant="accent" disabled={!text.trim() || busy} data-testid="assistant-send"><Send /> Ask</Button></form></Card>
      <Panel title="Context" className="h-fit"><p className="text-sm text-slate-700">{a.context}</p>{["sourcing", "business", "procurement"].includes(k) && <Field label="Delivery town for landed costs" className="mt-3"><NativeSelect value={town} onChange={(e) => setTown(e.target.value)}>{TOWN_NAMES.map((t) => <option key={t}>{t}</option>)}</NativeSelect></Field>}<p className="mb-1 mt-4 text-xs font-medium text-slate-500">Suggested questions</p>{a.prompts.map((p) => <button key={p} disabled={busy} onClick={() => ask(p)} className="block w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-50">{p}</button>)}<p className="mt-3 border-t border-border pt-3 text-[11px] text-muted">Answers use fictional demonstration records. Assistants cannot change records without your confirmation.</p></Panel></div></div>;
}
