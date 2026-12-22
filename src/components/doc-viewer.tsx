"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Bot, Download } from "lucide-react";
import { toast } from "sonner";
import type { DocRecord } from "@/lib/types";
import { getFile } from "@/lib/files";
import { documentPdf, saveBlob } from "@/lib/pdf";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/overlays";
import { Button } from "@/components/ui/primitives";
import { DemoTag } from "@/components/shared";
import { fmtDate } from "@/lib/utils";

export async function downloadDoc(d: DocRecord) {
  const f = d.stored ? await getFile(d.id) : undefined;
  if (f) return saveBlob(f, d.name);
  if (/csv|plain/.test(d.mime)) return saveBlob(new Blob([d.text], { type: d.mime }), d.name);
  const p = await documentPdf(d); saveBlob(p.blob, p.name.replace(/\.[a-z]+$/i, "") + ".pdf");
}
export function DocViewer({ doc, onClose }: { doc: DocRecord | null; onClose: () => void }) {
  return <Dialog open={Boolean(doc)} onOpenChange={(o) => !o && onClose()}>{doc && <DialogContent size="xl"><DialogHeader title={doc.name} description={`${doc.category} · ${fmtDate(doc.at)}`} /><DialogBody><Preview key={doc.id} d={doc} /></DialogBody><DialogFooter>{doc.sample && <DemoTag className="mr-auto">Fictional sample</DemoTag>}{doc.text && <Button variant="outline" asChild><Link href={`/assistants/documents?doc=${doc.id}`}><Bot /> Analyse with AI</Link></Button>}<Button onClick={() => downloadDoc(doc).catch(() => toast.error("The document could not be downloaded."))}><Download /> Download</Button></DialogFooter></DialogContent>}</Dialog>;
}
function Preview({ d }: { d: DocRecord }) {
  const [url, setUrl] = useState<string>();
  const visual = d.stored && (/pdf/.test(d.mime) || /^image\//.test(d.mime));
  useEffect(() => { if (!visual) return; let u = "", live = true; void getFile(d.id).then((b) => { if (b && live) { u = URL.createObjectURL(b); setUrl(u); } }); return () => { live = false; if (u) URL.revokeObjectURL(u); }; }, [d.id, visual]);
  // eslint-disable-next-line @next/next/no-img-element
  if (url && /^image\//.test(d.mime)) return <img src={url} alt={d.name} className="mx-auto max-h-[60vh] rounded-md" />;
  if (url) return <iframe src={url} title={d.name} className="h-[60vh] w-full rounded-md border border-border" />;
  return <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap rounded-md border border-border bg-slate-50 p-4 font-sans text-sm leading-relaxed text-slate-700" data-testid="doc-text">{d.text || "No preview is available for this file."}</pre>;
}
