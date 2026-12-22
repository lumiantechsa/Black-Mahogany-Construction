"use client";
import * as React from "react";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/overlays";
import { Button, Checkbox, Field, Input, NativeSelect, Textarea } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export type Values = Record<string, string>;
export interface FieldDef {
  name: string; label: string; type?: "text" | "email" | "tel" | "number" | "date" | "datetime-local" | "textarea" | "select" | "multi" | "checkbox"; options?: (string | { value: string; label: string })[]; required?: boolean; full?: boolean; min?: number; max?: number; step?: string; hint?: string; placeholder?: string; rows?: number; show?: (v: Values) => boolean;
}
export const opt = (value: string, label: string) => ({ value, label });
export function validate(fields: FieldDef[], v: Values) {
  const e: Values = {};
  for (const f of fields) {
    if (f.show && !f.show(v)) continue;
    const x = (v[f.name] ?? "").trim();
    if (f.required && !x) e[f.name] = `${f.label} is required`;
    else if (x && f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)) e[f.name] = "Enter a valid email address";
    else if (x && f.type === "tel" && !/^\+?[\d\s()-]{9,18}$/.test(x)) e[f.name] = "Enter a valid telephone number";
    else if (x && f.type === "number") { const n = Number(x); if (!Number.isFinite(n)) e[f.name] = "Enter a number"; else if (f.min !== undefined && n < f.min) e[f.name] = `Must be at least ${f.min}`; else if (f.max !== undefined && n > f.max) e[f.name] = `Must be at most ${f.max}`; }
  }
  return e;
}
/** Form dialog driven by a field list, with validation. Values are strings; callers convert. */
export function FormDialog({ open, onClose, title, description, fields, initial = {}, submit = "Save", onSubmit, size = "lg", children }: { open: boolean; onClose: () => void; title: string; description?: string; fields: FieldDef[]; initial?: Values; submit?: string; onSubmit: (v: Values) => void | string | Promise<void | string>; size?: "sm" | "md" | "lg" | "xl"; children?: (v: Values, set: (p: Values) => void) => React.ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      {open && <DialogContent size={size}><Body {...{ onClose, title, description, fields, initial, submit, onSubmit, children }} /></DialogContent>}
    </Dialog>
  );
}
function Body({ onClose, title, description, fields, initial, submit, onSubmit, children }: { onClose: () => void; title: string; description?: string; fields: FieldDef[]; initial: Values; submit: string; onSubmit: (v: Values) => void | string | Promise<void | string>; children?: (v: Values, set: (p: Values) => void) => React.ReactNode }) {
  const [v, setV] = React.useState<Values>(initial);
  const [err, setErr] = React.useState<Values>({});
  const [busy, setBusy] = React.useState(false);
  const set = (p: Values) => { setV((x) => ({ ...x, ...p })); setErr((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in p)))); };
  const go = async (ev: React.FormEvent) => { ev.preventDefault(); ev.stopPropagation(); const e = validate(fields, v); setErr(e); if (Object.keys(e).length) return; setBusy(true); const r = await onSubmit(v); setBusy(false); if (typeof r === "string" && r) setErr({ _: r }); else onClose(); };
  return (
    <form onSubmit={go} noValidate className="grid max-h-[90vh] grid-rows-[auto_minmax(0,1fr)_auto]">
      <DialogHeader title={title} description={description} />
      <DialogBody>
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.filter((f) => !f.show || f.show(v)).map((f) => {
            const common = { value: v[f.name] ?? "", onChange: (e: { target: { value: string } }) => set({ [f.name]: e.target.value }), "aria-invalid": Boolean(err[f.name]), "data-testid": `f-${f.name}`, placeholder: f.placeholder, className: err[f.name] ? "border-red-400" : undefined };
            const options = f.options?.map((o) => (typeof o === "string" ? { value: o, label: o } : o)) ?? [];
            const picked = (v[f.name] ?? "").split("|").filter(Boolean);
            return (
              <div key={f.name} className={cn((f.full || f.type === "textarea" || f.type === "multi") && "sm:col-span-2")}>
                {f.type === "checkbox" ? <label className="flex h-full cursor-pointer items-center gap-2 pt-4 text-sm text-slate-700"><Checkbox checked={v[f.name] === "yes"} onCheckedChange={(c) => set({ [f.name]: c ? "yes" : "" })} /> {f.label}</label>
                  : f.type === "multi" ? <fieldset><legend className="mb-1.5 text-xs font-medium text-slate-600">{f.label}</legend><div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto">{options.map((o) => <button type="button" key={o.value} aria-pressed={picked.includes(o.value)} onClick={() => set({ [f.name]: (picked.includes(o.value) ? picked.filter((x) => x !== o.value) : [...picked, o.value]).join("|") })} className={cn("cursor-pointer rounded-md border px-2 py-1 text-xs", picked.includes(o.value) ? "border-brand bg-brand text-white" : "border-border bg-surface text-slate-600 hover:bg-slate-50")}>{o.label}</button>)}</div></fieldset>
                  : <Field label={f.label + (f.required ? " *" : "")} hint={f.hint}>{f.type === "textarea" ? <Textarea rows={f.rows ?? 4} {...common} /> : f.type === "select" ? <NativeSelect {...common}>{!f.required || !v[f.name] ? <option value="">{f.required ? "Select…" : "None"}</option> : null}{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</NativeSelect> : <Input type={f.type ?? "text"} step={f.type === "number" ? (f.step ?? "any") : undefined} min={f.min} {...common} />}</Field>}
                {err[f.name] && <p className="mt-1 text-xs text-red-600" role="alert">{err[f.name]}</p>}
              </div>
            );
          })}
        </div>
        {children?.(v, set)}
        {err._ && <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{err._}</p>}
      </DialogBody>
      <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy} data-testid="form-submit">{submit}</Button></DialogFooter>
    </form>
  );
}
export function ConfirmDialog({ open, onClose, title, description, confirm, destructive, onConfirm }: { open: boolean; onClose: () => void; title: string; description: string; confirm: string; destructive?: boolean; onConfirm: () => void }) {
  return <Dialog open={open} onOpenChange={(o) => !o && onClose()}>{open && <DialogContent size="sm"><DialogHeader title={title} /><DialogBody><p className="text-sm text-slate-600">{description}</p></DialogBody><DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button variant={destructive ? "destructive" : "default"} onClick={() => { onConfirm(); onClose(); }} data-testid="confirm">{confirm}</Button></DialogFooter></DialogContent>}</Dialog>;
}
