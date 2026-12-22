export type ID = string;
export type AppRole = "director" | "admin" | "procurement" | "qs" | "engineer" | "pm";

export interface Employee { id: ID; name: string; title: string; email: string; phone: string; role: AppRole; avatarColor: string }
export interface Note { id: ID; at: string; byId: ID; text: string }

// ── Customers & enquiries
export interface Customer {
  id: ID; name: string; company: string; email: string; phone: string; type: string;
  address: string; town: string; createdAt: string; assignedIds: ID[]; notes: Note[]; archived: boolean;
}
export const ENQUIRY_SOURCES = ["Website", "Email", "WhatsApp", "Telephone", "Manual"] as const;
export type EnquirySource = (typeof ENQUIRY_SOURCES)[number];
export const ENQUIRY_STATUSES = ["New", "Under review", "Awaiting information", "Site visit scheduled", "Estimating", "Quoted", "Won", "Lost"] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];
export interface EnquiryAnalysis {
  at: string; model: string; summary: string; requirements: string[]; missing: string[]; questions: string[];
  nextSteps: string[]; furtherAssessment: "Site visit recommended" | "More information needed first" | "Not required"; assessmentReason: string;
  draftResponse: string; review: "Pending" | "Approved" | "Dismissed";
}
export interface Enquiry {
  id: ID; ref: string; customerId: ID; source: EnquirySource; projectType: string; title: string; description: string; town: string; address: string;
  budget?: number; timeframe?: string; receivedAt: string; status: EnquiryStatus; assignedId?: ID; priority: Priority; analysis?: EnquiryAnalysis;
  nextAction: string; notes: Note[]; archived: boolean; unread: boolean;
}
export const PRIORITIES = ["Low", "Medium", "High", "Urgent"] as const;
export type Priority = (typeof PRIORITIES)[number];

// ── Suppliers & catalogue
export type DocStatus = "Verified" | "Pending" | "Expired" | "Missing";
export interface Supplier {
  id: ID; name: string; contact: string; email: string; phone: string; town: string; categories: string[]; areas: string[]; terms: string;
  preferred: boolean; archived: boolean; notes: Note[]; qualityDocs: { name: string; status: DocStatus; expires?: string }[];
  /** Delivery tariff used by the landed-cost engine. */
  delivery: { baseFee: number; perKm: number; truckTonnes: number };
  performance: { month: string; deliveries: number; onTime: number }[];
  createdAt: string;
}
export interface PricePoint { at: string; price: number }
export interface Material {
  id: ID; sku: string; name: string; category: string; unit: string; spec: string; grade: string; price: number; massKg: number;
  updatedAt: string; history: PricePoint[]; notes: string; archived: boolean;
}
export interface Offer {
  id: ID; supplierId: ID; materialId: ID; price: number; stock: number; leadDays: number; validUntil: string; updatedAt: string;
  spec: string; grade: string; docs: DocStatus; source: "Catalogue" | "Supplier quotation"; history: PricePoint[];
}

// ── Sourcing
export interface ReqLine { id: ID; materialId: ID; description: string; spec: string; qty: number; unit: string }
export interface Selection { lineId: ID; offerId: ID; supplierId: ID; materialId: ID; qty: number; unitPrice: number; delivery: number; leadDays: number }
export interface AIRecommendation {
  at: string; model: string; planKey: string; summary: string; tradeoffs: string[]; risks: string[];
  offerNotes: { offerId: ID; verdict: "Recommended" | "Acceptable" | "Not suitable"; explanation: string }[];
}
export type SourcingStatus = "Draft" | "Offers compared" | "RFQ sent" | "Responses received" | "Supplier selected" | "Procurement created";
export interface SourcingRequest {
  id: ID; ref: string; title: string; text: string; town: string; address: string; requiredDate?: string; budget?: number; quality: string; conditions: string[];
  lines: ReqLine[]; status: SourcingStatus; selections: Selection[]; planKey?: string; recommendation?: AIRecommendation; interpretedBy: string;
  enquiryId?: ID; quotationId?: ID; projectId?: ID; createdAt: string; createdById: ID; unmatched: string[];
}
export interface RFQ {
  id: ID; ref: string; sourcingId?: ID; supplierIds: ID[]; lines: ReqLine[]; message: string; status: "Draft" | "Sent" | "Responses received"; sentAt?: string; createdAt: string; dueDate: string; town: string;
}
export interface SupplierQuote {
  id: ID; ref: string; supplierId: ID; rfqId?: ID; sourcingId?: ID; receivedAt: string; validUntil: string; delivery: number; leadDays: number; terms: string;
  lines: { materialId: ID; description: string; unit: string; qty: number; price: number; available: number }[]; status: "Awaiting review" | "Accepted" | "Declined";
}

// ── Site visits
export const PAYMENT_STAGES = ["Not requested", "Fee requested", "Customer confirmed payment", "Payment received"] as const;
export type PaymentStatus = (typeof PAYMENT_STAGES)[number];
export interface SiteReport { ground: string; access: string; services: string; risks: string; observations: string; recommendations: string; submittedAt?: string }
export interface ScopeDraft { at: string; model: string; summary: string; scope: string; missing: string[]; reviewed: boolean; materials: { materialId: ID; qty: number | null; basis: string }[] }
export interface SiteVisit {
  id: ID; ref: string; enquiryId?: ID; customerId: ID; start: string; hours: number; fee: number; payment: PaymentStatus; customerConfirmed: boolean;
  status: "Scheduled" | "Approved" | "Completed" | "Cancelled"; engineerId?: ID; address: string; town: string; checklist: { label: string; done: boolean }[];
  measurements: { id: ID; label: string; value: string; unit: string }[]; photos: { id: ID; name: string; docId?: ID }[];
  report: SiteReport; qsNotes: string; draft?: ScopeDraft; submittedToQs: boolean;
}

// ── Quotations
export const COST_SECTIONS = ["Materials", "Labour", "Plant and equipment", "Transport", "Subcontractors", "Site establishment"] as const;
export type CostSection = (typeof COST_SECTIONS)[number];
export interface CostLine {
  id: ID; section: CostSection; description: string; materialId?: ID; unit: string; qty: number; unitCost: number; discountPct: number;
  source: "Manual" | "Catalogue" | "AI draft" | "Supplier offer"; supplierId?: ID; offerId?: ID; previousCost?: number; verify?: boolean; basis?: string;
}
export const QUOTE_STATUSES = ["Draft", "Awaiting approval", "Approved", "Sent", "Accepted", "Rejected", "Expired"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];
export interface Pricing { overheadPct: number; contingencyPct: number; mode: "markup" | "margin"; markupPct: number; marginPct: number; discountPct: number; vat: "standard" | "zero-rated" | "none"; vatRate: number }
export interface Quotation {
  id: ID; ref: string; title: string; customerId: ID; enquiryId?: ID; visitId?: ID; projectId?: ID; town: string; address: string; status: QuoteStatus;
  scope: string; assumptions: string; exclusions: string; terms: string; lines: CostLine[]; pricing: Pricing; missing: string[];
  revision: number; revisions: { rev: number; at: string; byId: ID; note: string; lines: CostLine[]; pricing: Pricing; total: number }[];
  createdAt: string; preparedById: ID; approvedAt?: string; approvedById?: ID; sentAt?: string; decidedAt?: string; decisionNote?: string; validUntil: string;
}

// ── Procurement
export const PROC_STAGES = ["Material requirement identified", "Supplier comparison", "Preferred supplier selected", "Purchase request", "Management approval", "Purchase order", "Supplier confirmation", "Delivery scheduled", "Goods received"] as const;
export type ProcStatus = "Requirement identified" | "Comparing suppliers" | "Supplier selected" | "Awaiting approval" | "Approved" | "Ordered" | "Completed" | "Rejected";
export interface ProcLine { id: ID; materialId?: ID; description: string; unit: string; qty: number; estUnitCost: number; supplierId?: ID; offerId?: ID; unitPrice?: number }
export interface ProcurementRequest {
  id: ID; ref: string; title: string; projectId?: ID; quotationId?: ID; sourcingId?: ID; status: ProcStatus; lines: ProcLine[]; delivery: { supplierId: ID; amount: number }[];
  requiredDate: string; town: string; requestedById: ID; approvedById?: ID; approvedAt?: string; createdAt: string; history: { at: string; text: string; byId: ID }[];
}
export type POStatus = "Issued" | "Confirmed" | "Delivery scheduled" | "Partially received" | "Received" | "Cancelled";
export interface PurchaseOrder {
  id: ID; ref: string; requestId?: ID; projectId?: ID; supplierId: ID; town: string; lines: { id: ID; materialId?: ID; description: string; unit: string; qty: number; unitPrice: number; estUnitCost: number; received: number }[];
  delivery: number; status: POStatus; issuedAt: string; confirmedAt?: string; expectedDate: string;
  receipts: { id: ID; ref: string; at: string; byId: ID; note: string; lines: { lineId: ID; qty: number }[] }[];
}

// ── Projects & tasks
export type ProjectStatus = "Planning" | "In progress" | "On hold" | "Completed";
export interface Project {
  id: ID; ref: string; name: string; customerId: ID; quotationId?: ID; managerId: ID; teamIds: ID[]; status: ProjectStatus; startDate: string; endDate: string; town: string; address: string;
  value: number; scope: string; budget: { category: string; amount: number }[]; expenses: { id: ID; at: string; category: string; amount: number; description: string; poId?: ID }[];
  claims: { id: ID; at: string; amount: number; description: string }[]; materials: { materialId?: ID; description: string; unit: string; qty: number; unitCost: number }[];
  milestones: { id: ID; title: string; due: string; done: boolean }[]; reports: Note[]; progress: number;
  aiSummary?: { at: string; model: string; summary: string; outstanding: string[]; risks: string[] };
}
export const TASK_TYPES = ["Task", "Supplier follow-up", "Quotation deadline", "Procurement approval", "Internal meeting"] as const;
export const TASK_STATUSES = ["To do", "In progress", "Blocked", "Done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export interface Task {
  id: ID; title: string; type: (typeof TASK_TYPES)[number]; assigneeId: ID; due: string; status: TaskStatus; priority: Priority; notes: string; refs: EntityRef[]; createdAt: string; completedAt?: string;
}

// ── Communications, calls, documents
export type EntityType = "customer" | "enquiry" | "supplier" | "material" | "sourcing" | "rfq" | "visit" | "quotation" | "procurement" | "po" | "project" | "task" | "document";
export interface EntityRef { type: EntityType; id: ID }
export const CHANNELS = ["Email", "WhatsApp", "Telephone", "Internal note"] as const;
export type Channel = (typeof CHANNELS)[number];
export interface Communication { id: ID; channel: Channel; direction: "in" | "out"; at: string; party: { type: "customer" | "supplier" | "internal"; id: ID }; subject: string; body: string; refs: EntityRef[]; read: boolean }
export interface CallRecord {
  id: ID; scenario: string; callerName: string; phone: string; at: string; durationSec: number; transcript: { speaker: "AI" | "Caller"; text: string }[];
  captured: { label: string; value: string }[]; summary: string; nextAction: string; escalation: string; outcome: string; refs: EntityRef[];
}
export const DOC_CATEGORIES = ["Supplier quotation", "Bill of quantities", "Site assessment report", "Customer quotation", "Purchase order", "Project document", "Material specification", "Internal report", "Photograph"] as const;
export interface DocRecord {
  id: ID; name: string; category: (typeof DOC_CATEGORIES)[number]; mime: string; size: number; at: string; byId: ID; refs: EntityRef[];
  /** Extracted or sample text used for previews and AI analysis. */
  text: string; stored: boolean; sample?: boolean;
}

// ── AI conversations, activity, notifications
export type AssistantKey = "sourcing" | "estimating" | "procurement" | "business" | "admin";
export interface ChatMsg {
  id: ID; role: "user" | "assistant"; text: string; at: string; error?: boolean; model?: string; basis?: string; followUps?: string[];
  links?: { href: string; label: string; meta?: string }[]; proposals?: { title: string; type: Task["type"]; role: AppRole; dueInDays: number; priority: Priority; notes: string; created?: boolean }[];
}
export interface Activity { id: ID; at: string; actorId: ID | "ai" | "system"; text: string; refs: EntityRef[]; kind: "create" | "update" | "status" | "ai" | "simulated" }
export interface AppNotification { id: ID; at: string; title: string; body: string; href?: string; read: boolean; roles?: AppRole[] }

export interface RolePermissions { modules: string[]; approveQuotes: boolean; approveProcurement: boolean; viewFinance: boolean; editCatalogue: boolean; editSuppliers: boolean; editQuotes: boolean; editVisits: boolean; procure: boolean; editProjects: boolean; admin: boolean }
export type PermissionFlag = Exclude<keyof RolePermissions, "modules">;
export interface Settings {
  company: { address: string; phone: string; email: string; vatNo: string; regNo: string; primaryColor: string; accentColor: string };
  visits: { fee: number; hours: number; checklist: string[] };
  pricing: Pricing & { validityDays: number; terms: string };
  procurement: { approvalLimit: number };
  notifications: Record<"enquiries" | "procurement" | "quotations" | "projects", boolean>;
  permissions: Record<AppRole, RolePermissions>;
}

export interface DataState {
  employees: Employee[]; customers: Customer[]; enquiries: Enquiry[]; suppliers: Supplier[]; materials: Material[]; offers: Offer[];
  sourcing: SourcingRequest[]; rfqs: RFQ[]; supplierQuotes: SupplierQuote[]; visits: SiteVisit[]; quotations: Quotation[];
  procurement: ProcurementRequest[]; orders: PurchaseOrder[]; projects: Project[]; tasks: Task[]; communications: Communication[]; calls: CallRecord[];
  documents: DocRecord[]; activities: Activity[]; notifications: AppNotification[]; chats: Record<AssistantKey, ChatMsg[]>; settings: Settings;
  counters: Record<string, number>; seededAt: string;
}
