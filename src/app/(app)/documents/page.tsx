"use client";
import { useState } from "react";
import { Bot, Download, Eye, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { openModal } from "@/lib/store/ui";
import { deleteFile } from "@/lib/files";
import { hrefFor, recordExists } from "@/lib/ai/actions";
import { DOC_CATEGORIES, type DocRecord } from "@/lib/types";
import { DataTable, Two } from "@/components/data-table";
import { ConfirmDialog } from "@/components/form-dialog";
import { DocViewer, downloadDoc } from "@/components/doc-viewer";
import { Button, NativeSelect } from "@/components/ui/primitives";
import { DemoTag, EmployeeAvatar, PageHeader } from "@/components/shared";
import { fmtDate } from "@/lib/utils";

const LABEL: Record<string, string> = { po: "Order", visit: "Site visit" };
export default function DocumentsPage() {
  const s = useApp(), [open, setOpen] = useState<DocRecord | null>(null), [del, setDel] = useState<DocRecord | null>(null);
  const refs = (d: DocRecord) => d.refs.filter((r) => hrefFor(r.type, r.id) && recordExists(r.type, r.id));
  const label = (t: string, id: string) => { const f = (l: { id: string }[]) => l.find((x) => x.id === id) as { ref?: string; name?: string } | undefined; const m: Record<string, { id: string }[]> = { project: s.projects, quotation: s.quotations, po: s.orders, visit: s.visits, enquiry: s.enquiries, sourcing: s.sourcing, supplier: s.suppliers, customer: s.customers, material: s.materials, procurement: s.procurement }; const x = f(m[t] ?? []); return x?.ref ?? x?.name ?? LABEL[t] ?? t; };
  return <div><PageHeader title="Documents" description="Supplier quotations, assessments, orders and project files" actions={<Button size="sm" onClick={() => openModal("document")} data-testid="upload-document"><Upload /> Upload</Button>} />
    <DataTable rows={s.documents} testId="documents-table" onRow={setOpen} exportName="documents" pageSize={15} search={(d) => `${d.name} ${d.category} ${d.text}`} searchPlaceholder="Search names and content" filters={[{ key: "c", label: "Category", options: [...DOC_CATEGORIES], get: (d) => d.category }]} defaultSort={{ key: "d", desc: true }} columns={[{ key: "n", header: "Document", cell: (d) => <div className="flex items-center gap-2"><Two a={d.name} b={`${Math.max(1, Math.round(d.size / 1024))} KB`} />{d.sample && <DemoTag>Sample</DemoTag>}</div>, sort: (d) => d.name, csv: (d) => d.name }, { key: "c", header: "Category", cell: (d) => <NativeSelect className="h-7 w-44 text-xs" aria-label={`Category: ${d.name}`} value={d.category} onChange={(e) => { s.patch("documents", d.id, { category: e.target.value as DocRecord["category"] }, `Document category changed to ${e.target.value}`); toast.success("Category updated"); }}>{DOC_CATEGORIES.map((x) => <option key={x}>{x}</option>)}</NativeSelect>, sort: (d) => d.category, csv: (d) => d.category }, { key: "l", header: "Linked records", cell: (d) => <span className="flex max-w-[260px] flex-wrap gap-x-2 text-xs">{refs(d).slice(0, 3).map((r) => <Link key={r.type + r.id} href={hrefFor(r.type, r.id)!} className="text-accent-brand hover:underline">{label(r.type, r.id)}</Link>)}</span>, csv: (d) => refs(d).map((r) => label(r.type, r.id)).join("; ") }, { key: "b", header: "Added by", cell: (d) => <EmployeeAvatar id={d.byId} /> }, { key: "d", header: "Date", cell: (d) => <span className="whitespace-nowrap">{fmtDate(d.at)}</span>, sort: (d) => d.at, csv: (d) => d.at.slice(0, 10) }, { key: "a", header: "", cell: (d) => <span className="flex justify-end"><Button size="icon-sm" variant="ghost" aria-label={`Preview ${d.name}`} onClick={() => setOpen(d)}><Eye /></Button><Button size="icon-sm" variant="ghost" aria-label={`Download ${d.name}`} onClick={() => downloadDoc(d).catch(() => toast.error("The document could not be downloaded."))}><Download /></Button>{d.text && <Button size="icon-sm" variant="ghost" asChild><Link href={`/assistants/documents?doc=${d.id}`} aria-label={`Analyse ${d.name}`}><Bot /></Link></Button>}<Button size="icon-sm" variant="ghost" aria-label={`Delete ${d.name}`} onClick={() => setDel(d)}><Trash2 /></Button></span> }]} />
    <DocViewer doc={open} onClose={() => setOpen(null)} /><ConfirmDialog open={Boolean(del)} onClose={() => setDel(null)} title="Delete this document?" description={del?.name ?? ""} confirm="Delete document" destructive onConfirm={() => { void deleteFile(del!.id); s.deleteDocument(del!.id); toast.success("Document deleted"); }} /></div>;
}
