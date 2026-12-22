export const AI_TASKS = ["enquiry", "scope", "sourcing-parse", "sourcing-recommend", "rfq", "estimate", "message", "assistant", "project-summary", "document", "catalogue"] as const;
export type AITask = (typeof AI_TASKS)[number];
export interface AIResponse<T> { data: T; model: string }

export interface EnquiryResult { summary: string; requirements: string[]; missing: string[]; questions: string[]; nextSteps: string[]; furtherAssessment: "Site visit recommended" | "More information needed first" | "Not required"; assessmentReason: string; draftResponse: string }
export interface ScopeResult { summary: string; scope: string; missing: string[]; materials: { materialId: string; quantity: number | null; basis: string }[] }
export interface ParseResult { title: string; lines: { materialId: string | null; requested: string; specification: string; quantity: number | null; unit: string }[]; town: string | null; requiredDate: string | null; quality: string; budget: number | null; conditions: string[]; notes: string }
export interface RecommendResult { planKey: string; summary: string; tradeoffs: string[]; risks: string[]; offerNotes: { offerId: string; verdict: "Recommended" | "Acceptable" | "Not suitable"; explanation: string }[] }
export interface EstimateResult { summary: string; scope: string; assumptions: string; exclusions: string; missing: string[]; materials: { materialId: string; quantity: number | null; basis: string }[]; resources: { rateKey: string; quantity: number | null; basis: string }[] }
export interface MessageResult { subject: string; body: string }
export interface AssistantResult { answer: string; basis: string; followUps: string[]; links: { type: string; id: string; label: string; meta: string }[]; proposedTasks: { title: string; type: string; role: string; dueInDays: number; priority: string; notes: string }[] }
export interface ProjectSummaryResult { summary: string; outstanding: string[]; risks: string[] }
export const DOC_MODES = { summary: "Summarise", quotation: "Extract supplier quotation", materials: "Identify material requirements", specification: "Extract specifications", compare: "Compare quotations", missing: "Find missing information" } as const;
export type DocMode = keyof typeof DOC_MODES;
export interface DocumentResult {
  summary: string; keyPoints: string[]; missing: string[]; specifications: { item: string; requirement: string }[];
  supplier: { name: string | null; quoteNumber: string | null; validUntil: string | null; leadDays: number | null; delivery: number | null; terms: string | null };
  items: { description: string; materialId: string | null; quantity: number | null; unit: string | null; unitPrice: number | null; document: string }[];
  comparison: { aspect: string; finding: string }[];
}
export interface CatalogueResult { name: string; category: string; unit: string; specification: string; grade: string; massKg: number | null; notes: string; toConfirm: string[] }
