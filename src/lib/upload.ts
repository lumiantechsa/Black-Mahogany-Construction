"use client";
import type { DocRecord, EntityRef } from "@/lib/types";
import { useApp } from "@/lib/store";
import { putFile } from "@/lib/files";
import { uid } from "@/lib/utils";

const MAX = 8 * 1024 * 1024;
/** Keep the file in this browser and read its text through the server's extraction route. */
export async function uploadDocument(file: File, category: DocRecord["category"], refs: EntityRef[]): Promise<{ id?: string; error?: string; warning?: string }> {
  if (file.size > MAX) return { error: "Files are limited to 8 MB." };
  if (!file.size) return { error: "This file is empty." };
  const image = /^image\/(png|jpeg|webp)$/.test(file.type);
  let text = "", warning: string | undefined;
  if (!image) {
    const body = new FormData(); body.append("file", file);
    try {
      const r = await fetch("/api/documents/extract", { method: "POST", body }); const j = await r.json();
      if (!r.ok) return { error: j.error?.message ?? "The document could not be read." };
      text = j.text; if (j.truncated) warning = "Only the first part of this long document is available to the AI assistants.";
    } catch { return { error: "Could not reach the server to read this document." }; }
  }
  const id = uid("doc"), stored = await putFile(id, file);
  if (!stored) warning = "The original file could not be kept in this browser. Its text is available.";
  useApp.getState().addDocument({ id, name: file.name.slice(0, 140), category: image ? "Photograph" : category, mime: file.type || "application/octet-stream", size: file.size, refs, text, stored });
  return { id, warning };
}
