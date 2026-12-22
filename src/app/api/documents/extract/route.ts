import { checkOrigin, rateLimit } from "@/lib/server/guard";
import { AIError } from "@/lib/server/openai";
import { extractText, MAX_FILE } from "@/lib/server/extract";

export const runtime = "nodejs";

/** POST /api/documents/extract — returns the text of one uploaded document. The file is not stored on the server. */
export async function POST(req: Request) {
  try {
    checkOrigin(req);
    rateLimit(req, false);
    if (Number(req.headers.get("content-length") ?? 0) > MAX_FILE + 10_000) throw new AIError(413, "too_large", "Files are limited to 8 MB.");
    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw new AIError(400, "bad_request", "Choose a file to upload.");
    if (file.size > MAX_FILE) throw new AIError(413, "too_large", "Files are limited to 8 MB.");
    return Response.json(await extractText(file.name, new Uint8Array(await file.arrayBuffer())), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const err = e instanceof AIError ? e : new AIError(500, "server_error", "The document could not be processed.");
    return Response.json({ error: { code: err.code, message: err.message } }, { status: err.status });
  }
}
