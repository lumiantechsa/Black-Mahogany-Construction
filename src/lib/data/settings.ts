import type { AppRole, PermissionFlag, RolePermissions, Settings } from "@/lib/types";
import { branding } from "@/config/branding";

export type ModuleKey = "dashboard" | "enquiries" | "customers" | "sourcing" | "suppliers" | "catalogue" | "procurement" | "site-visits" | "quotations" | "projects" | "tasks" | "communications" | "documents" | "assistants" | "reports" | "settings" | "notifications";

export const ROLE_LABEL: Record<AppRole, string> = {
  director: "Managing Director", admin: "Office Administrator", procurement: "Procurement Officer", qs: "Quantity Surveyor", engineer: "Engineer", pm: "Project Manager",
};
export const DEMO_USERS: Record<AppRole, string> = { director: "emp-md", admin: "emp-admin", procurement: "emp-proc", qs: "emp-qs", engineer: "emp-eng", pm: "emp-pm" };

export const PERMISSION_LABEL: Record<PermissionFlag, string> = {
  approveQuotes: "Approve quotations", approveProcurement: "Approve purchase requests", viewFinance: "View financial performance", editCatalogue: "Edit catalogue and prices",
  editSuppliers: "Manage suppliers", editQuotes: "Prepare estimates", editVisits: "Manage site visits", procure: "Source and order materials", editProjects: "Manage projects", admin: "Change settings",
};
const base: RolePermissions = { modules: [], approveQuotes: false, approveProcurement: false, viewFinance: false, editCatalogue: false, editSuppliers: false, editQuotes: false, editVisits: false, procure: false, editProjects: false, admin: false };
const common: ModuleKey[] = ["dashboard", "notifications", "tasks", "communications", "documents", "assistants"];
const role = (modules: ModuleKey[], flags: Partial<RolePermissions>): RolePermissions => ({ ...base, ...flags, modules: [...common, ...modules] });

export function defaultSettings(): Settings {
  return {
    company: { address: "Demonstration address, Pretoria, Gauteng", phone: "+27 12 555 0100", email: "office@blackmahogany.example", vatNo: "Demo VAT 4000000000", regNo: "Demo Reg 2016/000000/07", primaryColor: branding.colors.primary, accentColor: branding.colors.accent },
    visits: { fee: 2850, hours: 2, checklist: ["Site access and turning space confirmed", "Existing services located", "Ground conditions recorded", "Levels and dimensions measured", "Water and power availability checked", "Photographs taken", "Safety risks noted"] },
    pricing: {
      overheadPct: 8, contingencyPct: 5, mode: "markup", markupPct: 18, marginPct: 15, discountPct: 0, vat: "standard", vatRate: 15, validityDays: 30,
      terms: "1. Prices are valid for the period stated above.\n2. A 30% deposit is payable on acceptance; the balance is claimed monthly against measured progress.\n3. Quantities are subject to remeasurement on site.\n4. Structural and geotechnical designs are to be confirmed by the appointed professional engineer.",
    },
    procurement: { approvalLimit: 50000 },
    notifications: { enquiries: true, procurement: true, quotations: true, projects: true },
    permissions: {
      director: { modules: ["dashboard", "notifications", "enquiries", "customers", "sourcing", "suppliers", "catalogue", "procurement", "site-visits", "quotations", "projects", "tasks", "communications", "documents", "assistants", "reports", "settings"], approveQuotes: true, approveProcurement: true, viewFinance: true, editCatalogue: true, editSuppliers: true, editQuotes: true, editVisits: true, procure: true, editProjects: true, admin: true },
      admin: role(["enquiries", "customers", "suppliers", "site-visits", "quotations", "projects"], { editVisits: true, editSuppliers: true }),
      procurement: role(["sourcing", "suppliers", "catalogue", "procurement", "projects", "reports"], { editCatalogue: true, editSuppliers: true, procure: true }),
      qs: role(["enquiries", "customers", "sourcing", "suppliers", "catalogue", "procurement", "site-visits", "quotations", "projects", "reports"], { editCatalogue: true, editQuotes: true, procure: true, viewFinance: true }),
      engineer: role(["enquiries", "customers", "site-visits", "catalogue", "quotations", "projects"], { editVisits: true }),
      pm: role(["customers", "sourcing", "procurement", "site-visits", "quotations", "projects", "reports"], { editProjects: true, procure: true }),
    },
  };
}
