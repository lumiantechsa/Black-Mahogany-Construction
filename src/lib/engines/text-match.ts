import type { Material } from "@/lib/types";
import { TOWN_NAMES } from "@/lib/data/reference";

const UNIT_WORDS: Record<string, string> = { bags: "bag", bag: "bag", tonnes: "ton", tonne: "ton", tons: "ton", ton: "ton", t: "ton", m3: "m³", "m³": "m³", cubes: "m³", cubic: "m³", metres: "m", meters: "m", m: "m", m2: "m²", "m²": "m²", rolls: "roll", sheets: "sheet", days: "day", lengths: "each" };
const STOP = new Set(["of", "for", "and", "the", "a", "with", "to", "project", "find", "compare", "quality", "availability", "delivery", "costs", "cost", "total", "purchasing", "civil", "construction", "in", "at", "need", "we", "i", "please"]);
const stem = (w: string) => w.toLowerCase().replace(/s$/, "");
const words = (t: string) => t.toLowerCase().match(/[a-z0-9.,/]+/g)?.map(stem).filter((w) => w.length > 1 && !STOP.has(w)) ?? [];

/**
 * Keyword matcher used only when a user chooses to continue without AI.
 * It is never presented as an AI result.
 */
export function matchRequest(text: string, materials: Material[]) {
  const lines: { materialId: string; qty: number; description: string }[] = [];
  const unmatched: string[] = [];
  const clean = text.replace(/(\d)[ ,](?=\d{3}\b)/g, "$1");
  const parts = [...clean.matchAll(/(\d+(?:\.\d+)?)\s*(m³|m3|m²|m2|[a-z]+)?\s*(?:of\s+)?((?:[^.;]|\.(?=\d))*?)(?=,\s*\d|,?\s+and\s+\d|\.\s|\.$|;|$)/gi)];
  for (const p of parts) {
    const qty = Number(p[1]);
    const unitWord = (p[2] ?? "").toLowerCase();
    const unit = UNIT_WORDS[unitWord];
    const phrase = `${unit ? "" : (p[2] ?? "")} ${p[3]}`.trim().split(/\bfor\b/i)[0];
    if (!qty || !phrase || /^(day|week|hour|month|january|february|march|april|may|june|july|august|september|october|november|december)/i.test(phrase || unitWord)) continue;
    const ws = words(phrase);
    let best: Material | undefined, score = 0;
    for (const m of materials.filter((x) => !x.archived)) {
      const hay = words(`${m.name} ${m.spec} ${m.category}`);
      const name = words(m.name);
      const sc = ws.reduce((a, w) => a + (name.includes(w) ? 2 : hay.includes(w) ? 1 : 0), 0) + (unit && m.unit === unit ? 0.6 : 0) - name.length * 0.01;
      if (sc > score) { score = sc; best = m; }
    }
    if (best && score >= 2) lines.push({ materialId: best.id, qty, description: best.name });
    else unmatched.push(p[0].trim());
  }
  return { lines, unmatched, town: TOWN_NAMES.find((t) => new RegExp(`\\b${t}\\b`, "i").test(text)) };
}
