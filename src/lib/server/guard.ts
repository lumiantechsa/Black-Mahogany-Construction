import "server-only";
import { AIError } from "./openai";

/**
 * Request guards for the AI endpoints. The key never leaves the server, but the
 * endpoints spend OpenAI credit, so they only accept same-origin requests,
 * cap the request size and rate-limit each client address.
 */

const MAX_BODY_BYTES = 400_000;
const WINDOW_MS = 60_000;
const buckets = new Map<string, { count: number; reset: number }>();

function limitPerMinute() {
  const n = Number(process.env.AI_RATE_LIMIT_PER_MINUTE);
  return Number.isFinite(n) && n > 0 ? n : 40;
}

let daily = { day: "", count: 0 };
/** Process-wide daily cap: a spending backstop that does not depend on the client address. */
function dailyLimit() {
  const n = Number(process.env.AI_DAILY_LIMIT);
  const max = Number.isFinite(n) && n > 0 ? n : 1500;
  const day = new Date().toISOString().slice(0, 10);
  if (daily.day !== day) daily = { day, count: 0 };
  daily.count += 1;
  if (daily.count > max) throw new AIError(429, "daily_limit", "The daily AI request limit for this demonstration has been reached.");
}

export function clientAddress(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

export function checkOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return; // same-origin fetches from some browsers and server tools omit it
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let originHost = "";
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new AIError(403, "forbidden", "Cross-origin requests are not allowed.");
  }
  if (!host || originHost !== host) throw new AIError(403, "forbidden", "Cross-origin requests are not allowed.");
}

export function rateLimit(req: Request, countDaily = true) {
  const key = clientAddress(req);
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + WINDOW_MS });
  } else {
    b.count += 1;
    if (b.count > limitPerMinute()) throw new AIError(429, "rate_limited", "Too many AI requests. Please wait a minute and try again.");
  }
  if (countDaily) dailyLimit();
  if (buckets.size > 5000) for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
}

export async function readJSON(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) throw new AIError(413, "too_large", "The request is too large.");
  try {
    const v = JSON.parse(text);
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error();
    return v as Record<string, unknown>;
  } catch {
    throw new AIError(400, "bad_request", "The request body must be a JSON object.");
  }
}
