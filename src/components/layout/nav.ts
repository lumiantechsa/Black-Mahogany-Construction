import { BarChart3, Bell, BookOpen, Bot, Boxes, FileText, FolderKanban, FolderOpen, Inbox, LayoutDashboard, ListChecks, MapPin, MessagesSquare, PackageSearch, Settings, Truck, Users } from "lucide-react";
import type { ModuleKey } from "@/lib/data/settings";
export interface NavItem { key: ModuleKey; label: string; href: string; icon: React.ElementType }
export const NAV: { section: string; items: NavItem[] }[] = [
  { section: "Overview", items: [
    { key: "dashboard", label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { key: "enquiries", label: "Enquiries", href: "/enquiries", icon: Inbox },
    { key: "customers", label: "Customers", href: "/customers", icon: Users },
  ] },
  { section: "Sourcing and supply", items: [
    { key: "sourcing", label: "Material Sourcing", href: "/sourcing", icon: PackageSearch },
    { key: "suppliers", label: "Suppliers", href: "/suppliers", icon: Truck },
    { key: "catalogue", label: "Material Catalogue", href: "/catalogue", icon: BookOpen },
    { key: "procurement", label: "Procurement", href: "/procurement", icon: Boxes },
  ] },
  { section: "Estimating and delivery", items: [
    { key: "site-visits", label: "Site Visits", href: "/site-visits", icon: MapPin },
    { key: "quotations", label: "Estimates & Quotations", href: "/quotations", icon: FileText },
    { key: "projects", label: "Projects", href: "/projects", icon: FolderKanban },
    { key: "tasks", label: "Tasks", href: "/tasks", icon: ListChecks },
  ] },
  { section: "Business management", items: [
    { key: "communications", label: "Communications", href: "/communications", icon: MessagesSquare },
    { key: "documents", label: "Documents", href: "/documents", icon: FolderOpen },
    { key: "assistants", label: "AI Assistants", href: "/assistants", icon: Bot },
    { key: "reports", label: "Reports", href: "/reports", icon: BarChart3 },
  ] },
  { section: "Administration", items: [{ key: "settings", label: "Settings", href: "/settings", icon: Settings }] },
];
/** Reached from the bell in the header rather than the sidebar. */
const NOTIFICATIONS: NavItem = { key: "notifications", label: "Notifications", href: "/notifications", icon: Bell };
export const ALL_NAV = [...NAV.flatMap((s) => s.items), NOTIFICATIONS];
export const moduleForPath = (path: string) => ALL_NAV.find((n) => path === n.href || path.startsWith(n.href + "/"));
