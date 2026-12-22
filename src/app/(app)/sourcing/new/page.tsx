"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Loader2, Plus, Scale, Trash2, Type } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { PRIMARY, PRIMARY_REQUEST } from "@/lib/data/seed";
import { TOWN_NAMES } from "@/lib/data/reference";
import { parseSourcing } from "@/lib/ai/actions";
import { matchRequest } from "@/lib/engines/text-match";
import { today } from "@/lib/engines/sourcing";
import type { ReqLine } from "@/lib/types";
import { AIButton, AIFail, Panel, RecordHeader, useAIAction } from "@/components/record";
import { Button, Card, Field, Input, NativeSelect, Textarea } from "@/components/ui/primitives";
import { AIBadge, Badge, Notice } from "@/components/shared";
import { cn, uid } from "@/lib/utils";

const STAGES = ["Analysing requirements", "Reviewing catalogue records", "Comparing available supplier offers", "Calculating delivery costs", "Evaluating specifications", "Preparing recommendations"];
export default function NewSourcing() {
  const s = useApp(), router = useRouter(), sp = useSearchParams(), ai = useAIAction();
  const enquiry = s.enquiries.find((e) => e.id === sp.get("enquiry")), quote = s.quotations.find((q) => q.id === sp.get("quote")) ?? s.quotations.find((q) => enquiry && q.enquiryId === enquiry.id), draft = s.visits.find((v) => enquiry && v.enquiryId === enquiry.id)?.draft;
  const mat = (id: string) => s.materials.find((m) => m.id === id);
  const fromRecords = (): ReqLine[] => {
    const src = sp.get("quote") && quote ? quote.lines.filter((l) => l.materialId).map((l) => ({ materialId: l.materialId!, qty: l.qty })) : (draft?.materials.map((m) => ({ materialId: m.materialId, qty: m.qty ?? 0 })) ?? []);
    return src.flatMap((x) => { const m = mat(x.materialId); return m ? [{ id: uid("l"), materialId: m.id, description: m.name, spec: m.spec, qty: x.qty, unit: m.unit }] : []; });
  };
  const [text, setText] = useState(sp.get("q") ?? (enquiry?.id === PRIMARY.enquiry ? PRIMARY_REQUEST : ""));
  const [lines, setLines] = useState<ReqLine[]>(() => (sp.get("quote") ? fromRecords() : []));
  const [f, setF] = useState({ title: quote?.title ?? enquiry?.title ?? "", town: quote?.town ?? enquiry?.town ?? "Pretoria", address: quote?.address ?? enquiry?.address ?? "", requiredDate: "", budget: "", quality: "As per catalogue specification", conditions: "" });
  const [by, setBy] = useState("Entered by employee"), [unmatched, setUnmatched] = useState<string[]>([]), [stage, setStage] = useState(-1), [err, setErr] = useState("");
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const interpret = () => ai.run(async () => {
    setStage(0);
    try {
      const r = await parseSourcing(text);
      setLines(r.parsed.map((l) => ({ ...l, id: uid("l") }))); setUnmatched(r.unmatched); setBy(r.model);
      set({ title: f.title || r.title, town: r.town && TOWN_NAMES.includes(r.town) ? r.town : f.town, requiredDate: r.requiredDate && r.requiredDate >= today() ? r.requiredDate : f.requiredDate, budget: r.budget ? String(r.budget) : f.budget, quality: r.quality || f.quality, conditions: r.conditions.join("\n") });
    } finally { setStage(-1); }
  }, "Request interpreted. Check the materials and quantities.");
  const match = () => { const r = matchRequest(text, s.materials); setLines(r.lines.flatMap((l) => { const m = mat(l.materialId); return m ? [{ id: uid("l"), materialId: m.id, description: m.name, spec: m.spec, qty: l.qty, unit: m.unit }] : []; })); setUnmatched(r.unmatched); setBy("Standard text matcher (not AI)"); set({ town: r.town ?? f.town, title: f.title || `Materials for ${r.town ?? f.town}` }); if (r.lines.length) toast.success(`${r.lines.length} materials matched by keyword`); else toast.error("No materials matched. Add them below."); };
  const started = useRef(false), auto = sp.get("run") === "1", first = useRef(interpret);
  useEffect(() => { if (auto && !started.current) { started.current = true; window.history.replaceState(null, "", "/sourcing/new"); void first.current(); } }, [auto]);
  const compare = async () => {
    if (!lines.length) return setErr("Add at least one material.");
    if (lines.some((l) => !(l.qty > 0))) return setErr("Enter a quantity above zero for every material.");
    if (!f.title.trim()) return setErr("Enter a title for this request.");
    if (f.requiredDate && f.requiredDate < today()) return setErr("The required date cannot be in the past.");
    if (f.budget && !(Number(f.budget) > 0)) return setErr("Enter a valid budget or leave it empty.");
    setErr("");
    for (let i = 1; i < STAGES.length; i++) { setStage(i); await new Promise((r) => setTimeout(r, 420)); }
    const id = s.createSourcing({ title: f.title.trim(), text, town: f.town, address: f.address, requiredDate: f.requiredDate || undefined, budget: f.budget ? Number(f.budget) : undefined, quality: f.quality, conditions: f.conditions.split("\n").map((x) => x.trim()).filter(Boolean), lines, interpretedBy: by, unmatched, enquiryId: enquiry?.id ?? quote?.enquiryId, quotationId: quote?.id, projectId: quote?.projectId });
    router.push(`/sourcing/${id}?recommend=1`);
  };
  const upd = (id: string, p: Partial<ReqLine>) => setLines((x) => x.map((l) => (l.id === id ? { ...l, ...p } : l)));
  return <div className="space-y-4">
    <RecordHeader back={{ href: "/sourcing", label: "Material Sourcing" }} title="New sourcing request" badges={enquiry && <Badge tone="navy">For {enquiry.title}</Badge>} />
    {stage >= 0 && <Card className="p-4" data-testid="sourcing-stages"><ol className="grid gap-2 sm:grid-cols-3 xl:grid-cols-6">{STAGES.map((x, i) => <li key={x} className={cn("relative overflow-hidden rounded-md border px-3 py-2 text-xs", i < stage ? "border-emerald-200 bg-emerald-50 text-emerald-900" : i === stage ? "border-accent-brand/40 bg-accent-brand/5 font-medium text-slate-900" : "border-border text-slate-400")}><span className="flex items-center gap-1.5">{i < stage ? <Check className="size-3.5" /> : i === stage ? <Loader2 className="size-3.5 animate-spin" /> : <span className="size-3.5 rounded-full border border-current" />}{x}</span>{i === stage && <span className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden"><span className="block h-full w-1/2 animate-scan bg-accent-brand" /></span>}</li>)}</ol></Card>}
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]"><div className="min-w-0 space-y-4">
      <Panel title={<>Describe what you need <AIBadge /></>}><Textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={PRIMARY_REQUEST} aria-label="Material request" data-testid="request-text" /><div className="mt-3 flex flex-wrap gap-2"><AIButton busy={ai.busy} disabled={!text.trim()} onClick={interpret} data-testid="interpret">Interpret with AI</AIButton><Button size="sm" variant="outline" disabled={!text.trim() || ai.busy} onClick={match} data-testid="match-text" title="Matches keywords to catalogue names. This does not use AI."><Type /> Use text matcher (not AI)</Button>{(draft?.materials.length ?? 0) > 0 && <Button size="sm" variant="outline" onClick={() => { setLines(fromRecords()); setBy("From site assessment"); toast.success("Materials copied from the site assessment"); }}>Use site assessment materials</Button>}</div><div className="mt-3"><AIFail error={ai.error} /></div></Panel>
      <Panel title={`Materials (${lines.length})`} sub={`Interpreted by: ${by}`} flush action={<Button size="xs" variant="outline" data-testid="add-line" onClick={() => { const m = s.materials.find((x) => !x.archived)!; setLines((x) => [...x, { id: uid("l"), materialId: m.id, description: m.name, spec: m.spec, qty: 1, unit: m.unit }]); }}><Plus /> Add material</Button>}>
        {lines.length ? <ul className="divide-y divide-border" data-testid="request-lines">{lines.map((l) => <li key={l.id} className="grid items-center gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_150px_32px]"><div className="min-w-0"><NativeSelect aria-label="Material" value={l.materialId} onChange={(e) => { const m = mat(e.target.value)!; upd(l.id, { materialId: m.id, description: m.name, spec: m.spec, unit: m.unit }); }}>{s.materials.filter((m) => !m.archived).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</NativeSelect><p className="mt-1 truncate text-xs text-muted">{l.spec}</p></div><div className="flex items-center gap-2"><Input type="number" min={0} step="any" aria-label="Quantity" value={l.qty || ""} onChange={(e) => upd(l.id, { qty: Number(e.target.value) })} className={cn("text-right", !(l.qty > 0) && "border-amber-400")} /><span className="w-10 text-xs text-muted">{l.unit}</span></div><Button size="icon-sm" variant="ghost" aria-label="Remove material" onClick={() => setLines((x) => x.filter((y) => y.id !== l.id))}><Trash2 /></Button></li>)}</ul> : <p className="px-4 py-8 text-center text-sm text-muted">Interpret a request or add materials yourself.</p>}
        {unmatched.length > 0 && <div className="p-4 pt-2"><Notice tone="amber">Not found in the catalogue: {unmatched.join("; ")}. Add these manually or create a catalogue item.</Notice></div>}</Panel></div>
      <Panel title="Delivery and requirements" className="h-fit"><div className="space-y-3"><Field label="Request title *"><Input value={f.title} onChange={(e) => set({ title: e.target.value })} data-testid="request-title" /></Field><Field label="Delivery town *"><NativeSelect value={f.town} onChange={(e) => set({ town: e.target.value })} data-testid="request-town">{TOWN_NAMES.map((t) => <option key={t}>{t}</option>)}</NativeSelect></Field><Field label="Delivery address"><Input value={f.address} onChange={(e) => set({ address: e.target.value })} /></Field><Field label="Required delivery date"><Input type="date" min={today()} value={f.requiredDate} onChange={(e) => set({ requiredDate: e.target.value })} /></Field><Field label="Budget (R, excluding VAT)"><Input type="number" min={0} value={f.budget} onChange={(e) => set({ budget: e.target.value })} /></Field><Field label="Quality requirements"><Input value={f.quality} onChange={(e) => set({ quality: e.target.value })} /></Field><Field label="Special conditions (one per line)"><Textarea rows={3} value={f.conditions} onChange={(e) => set({ conditions: e.target.value })} /></Field>
        {err && <p className="text-sm text-red-600" role="alert">{err}</p>}<Button className="w-full" disabled={stage >= 0} onClick={compare} data-testid="compare"><Scale /> Compare suppliers</Button></div></Panel></div></div>;
}
