// Test-only stand-in for the OpenAI Responses API. Playwright uses it so tests exercise the real
// server route without network access or cost. The application never uses it.
import http from "node:http";

const PORT = Number(process.argv[2] ?? 3299);
export const MOCK_KEY = "e2e-test-key";
const calls = [];

const section = (tag, input) => { const m = input.match(new RegExp(`<${tag}>\\n([\\s\\S]*?)\\n</${tag}>`)); try { return m ? JSON.parse(m[1]) : null; } catch { return null; } };
/** A value that satisfies a JSON schema, for fields a test does not care about. */
function fill(s) {
  const t = Array.isArray(s.type) ? (s.type.includes("null") ? "null" : s.type[0]) : s.type;
  if (t === "null") return null;
  if (s.enum) return s.enum[0];
  if (t === "object") return Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, fill(v)]));
  if (t === "array") return [];
  return t === "number" ? 1 : "Mock text";
}

function respond(name, input, schema) {
  const base = fill(schema);
  const has = (id) => input.includes(`"${id}"`);
  switch (name) {
    case "enquiry_analysis":
      return { ...base, summary: "Mock analysis: entrance civil works in Midrand.", requirements: ["Gatehouse platform", "Boundary wall"], missing: ["Budget", "Drawings"], questions: ["What is the budget?"], nextSteps: ["Schedule a site visit"], furtherAssessment: "Site visit recommended", draftResponse: "Good day\n\nPlease send your budget and drawings.\n\nKind regards" };
    case "project_scope":
      return { ...base, summary: "Mock scope summary.", scope: "1. Establish site.\n2. Build the platform.", missing: ["Cable route"], materials: [["mat-cem-425n", 500], ["mat-cru-19", 30], ["mat-blk-140", 2000], ["mat-snd-river", null]].map(([materialId, quantity]) => ({ materialId, quantity, basis: "Mock measurement" })) };
    case "sourcing_requirements":
      return { ...base, title: "Mock sourcing request", town: "Midrand", lines: [["mat-cem-425n", 500, "bag", "cement"], ["mat-cru-19", 30, "ton", "crusher stone"], ["mat-blk-140", 2000, "each", "blocks"]].map(([materialId, quantity, unit, requested]) => ({ materialId, quantity, unit, requested, specification: "As per catalogue" })) };
    case "sourcing_recommendation": {
      const offers = section("offers", input) ?? [];
      const plans = section("purchasing_options", input) ?? [];
      return { ...base, planKey: (plans.find((p) => p.key === "best-value") ?? plans[0]).key, summary: "Mock recommendation: the best value option has the lowest suitable landed cost.", tradeoffs: ["Faster delivery costs more."], risks: ["Confirm stock."], offerNotes: offers.map((o) => ({ offerId: o.offerId, verdict: "Acceptable", explanation: "Mock note." })) };
    }
    case "rfq_message": return { subject: "Request for quotation", body: "Good day\n\nMock RFQ body.\n\nKind regards" };
    case "draft_estimate":
      return { ...base, summary: "Mock estimate note.", scope: "Mock scope for the customer.", assumptions: "Mock assumption.", exclusions: "Mock exclusion.", missing: ["Access road length"], materials: [["mat-cem-425n", 500], ["mat-agg-g5", null]].filter(([m]) => has(m)).map(([materialId, quantity]) => ({ materialId, quantity, basis: "Mock basis" })), resources: [["lab-foreman", 10], ["lab-general", 40], ["pl-tlb", 5]].map(([rateKey, quantity]) => ({ rateKey, quantity, basis: "Mock allowance" })) };
    case "message_draft": return { subject: "Mock subject", body: "Good day\n\nMock message body.\n\nKind regards" };
    case "assistant_answer": {
      const id = input.match(/"id":"(prj-[^"]+)"/)?.[1] ?? "none";
      return { ...base, answer: "Mock answer from the records.", basis: "active projects", followUps: ["What else needs attention?"], links: [{ type: "project", id, label: "A project", meta: "" }, { type: "project", id: "does-not-exist", label: "Invalid link", meta: "" }], proposedTasks: [{ title: "Mock proposed task", type: "Task", role: "procurement", dueInDays: 2, priority: "High", notes: "" }] };
    }
    case "project_summary": return { summary: "Mock project summary.", outstanding: ["Confirm delivery"], risks: ["Rain delays"] };
    case "document_analysis":
      return { ...base, summary: "Mock document summary.", keyPoints: ["Mock key point"], missing: ["Test certificate"], supplier: { name: "Highveld Cement & Lime (Demo)", quoteNumber: "Q-1", validUntil: "2099-01-31", leadDays: 3, delivery: 1500, terms: "30 days" }, items: [{ description: "Cement 42.5N", materialId: "mat-cem-425n", quantity: 100, unit: "bag", unitPrice: 111.11, document: "Mock" }], comparison: [{ aspect: "Price", finding: "Mock finding" }] };
    case "catalogue_item": return { ...base, name: "Mock kerb stone", category: "Road construction materials", unit: "each", specification: "Mock specification", grade: "KERB", massKg: null, notes: "", toConfirm: ["Confirm the mass"] };
    default: return null;
  }
}

http.createServer((req, res) => {
  const send = (status, body) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
  if (req.url === "/__calls") return send(200, calls);
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    if (req.headers.authorization !== `Bearer ${MOCK_KEY}`) return send(401, { error: { message: "Invalid key" } });
    if (!req.url.endsWith("/responses")) return send(200, { id: "mock-model", object: "model", data: [] });
    const body = JSON.parse(raw), name = body.text?.format?.name;
    calls.push({ name, instructions: body.instructions, input: body.input });
    if (body.input.includes("FORCE_AI_ERROR")) return send(400, { error: { message: "Mock failure" } });
    const out = name ? respond(name, body.input, body.text.format.schema) : { ok: true };
    if (!out) return send(400, { error: { message: `Unknown schema ${name}` } });
    send(200, { id: "resp_mock", model: body.model, status: "completed", output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify(out) }] }], usage: { input_tokens: 10, output_tokens: 10, total_tokens: 20 } });
  });
}).listen(PORT, "127.0.0.1", () => console.log(`Mock OpenAI on ${PORT}`));
