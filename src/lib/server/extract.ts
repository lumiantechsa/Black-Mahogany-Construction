import "server-only";
import { AIError } from "./openai";

export const MAX_FILE = 8 * 1024 * 1024;
const MAX_TEXT = 60_000;
/** Office files are zip archives. Reject ones that would expand to an unreasonable size. */
function checkZip(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let total = 0, entries = 0;
  for (let i = 0; i + 46 <= b.length; i++) if (v.getUint32(i, true) === 0x02014b50) { total += v.getUint32(i + 24, true); entries++; i += 45; }
  if (!entries || total > 80 * 1024 * 1024 || entries > 5000) throw new AIError(415, "bad_file", "This Office file could not be read or is too large when expanded.");
}
const starts = (b: Uint8Array, s: string) => [...s].every((c, i) => b[i] === c.charCodeAt(0));

/** Extract plain text from a PDF, Word, Excel, CSV or text upload. The file content decides the parser, not only its name. */
export async function extractText(name: string, bytes: Uint8Array): Promise<{ text: string; truncated: boolean; kind: string }> {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  let text = "", kind = ext;
  try {
    if (ext === "pdf") {
      if (!starts(bytes, "%PDF")) throw new AIError(415, "bad_file", "This file is not a valid PDF.");
      const { extractText: pdf, getDocumentProxy } = await import("unpdf");
      const doc = await getDocumentProxy(bytes.slice());
      if (doc.numPages > 150) throw new AIError(413, "too_large", "PDF files are limited to 150 pages.");
      text = (await pdf(doc, { mergePages: false })).text.join("\n\n");
      kind = "PDF";
    } else if (ext === "docx") {
      if (!starts(bytes, "PK")) throw new AIError(415, "bad_file", "This file is not a valid Word document.");
      checkZip(bytes);
      const mammoth = await import("mammoth");
      text = (await mammoth.extractRawText({ buffer: Buffer.from(bytes) })).value;
      kind = "Word";
    } else if (ext === "xlsx") {
      if (!starts(bytes, "PK")) throw new AIError(415, "bad_file", "This file is not a valid Excel workbook.");
      checkZip(bytes);
      const { default: readSheets } = await import("read-excel-file/node");
      const sheets = await readSheets(Buffer.from(bytes));
      text = sheets.map((s) => `Sheet: ${s.sheet}\n${s.data.slice(0, 2000).map((r) => r.map((c) => (c instanceof Date ? c.toISOString().slice(0, 10) : (c ?? ""))).join(" | ")).join("\n")}`).join("\n\n");
      kind = "Excel";
    } else if (ext === "csv" || ext === "txt") {
      text = new TextDecoder("utf-8").decode(bytes);
      kind = ext.toUpperCase();
    } else throw new AIError(415, "unsupported", "Upload a PDF, Word (.docx), Excel (.xlsx), CSV or text file.");
  } catch (e) {
    if (e instanceof AIError) throw e;
    throw new AIError(422, "unreadable", "The document could not be read. It may be damaged or password-protected.");
  }
  text = text.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{4,}/g, "\n\n\n").trim();
  if (!text) throw new AIError(422, "no_text", "No text was found. Scanned documents need text recognition, which is not part of this demonstration.");
  return { text: text.slice(0, MAX_TEXT), truncated: text.length > MAX_TEXT, kind };
}
