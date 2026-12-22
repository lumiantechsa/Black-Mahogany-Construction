"use client";
import * as React from "react";
import Link from "next/link";
import { Globe, Mail, MessageCircle, Phone, PenLine, Users, Search, Inbox, Sparkles, Bot, Cog } from "lucide-react";
import type { Activity, ID } from "@/lib/types";
import { useApp } from "@/lib/store";
import { cn, fmtDateTime, fmtRelative, initials } from "@/lib/utils";
import { branding } from "@/config/branding";
import { Input } from "@/components/ui/primitives";
import { SAMPLE_MODEL } from "@/lib/data/reference";
import { useAIStatus } from "@/lib/ai/client";

// ── Status badge
const TONES = {
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
  blue: "bg-blue-50 text-blue-700 ring-blue-200",
  sky: "bg-sky-50 text-sky-700 ring-sky-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  orange: "bg-orange-50 text-orange-700 ring-orange-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  violet: "bg-violet-50 text-violet-700 ring-violet-200",
  teal: "bg-teal-50 text-teal-700 ring-teal-200",
  navy: "bg-brand/8 text-brand ring-brand/20",
} as const;
export type Tone = keyof typeof TONES;

const STATUS_TONE: Record<string, Tone> = {
  New: "blue", "Under review": "orange", "Awaiting information": "amber", "Site visit scheduled": "violet", Estimating: "navy", Quoted: "sky", Won: "green", Lost: "slate",
  Draft: "slate", "Awaiting approval": "amber", Approved: "teal", Sent: "blue", Accepted: "green", Rejected: "red", Declined: "red", Expired: "slate",
  Planning: "slate", "In progress": "blue", "On hold": "amber", Completed: "green", "To do": "slate", Blocked: "red", Done: "green", Scheduled: "blue", Cancelled: "slate",
  Low: "slate", Medium: "sky", High: "orange", Urgent: "red", Pending: "amber", Verified: "green", Missing: "red", Overdue: "red", "Awaiting review": "amber",
  "Not requested": "slate", "Fee requested": "amber", "Customer confirmed payment": "sky", "Payment received": "green",
  "Offers compared": "sky", "RFQ sent": "blue", "Responses received": "violet", "Supplier selected": "teal", "Procurement created": "green",
  "Requirement identified": "slate", "Comparing suppliers": "sky", Ordered: "blue", Issued: "slate", Confirmed: "teal", "Delivery scheduled": "violet", "Partially received": "amber", Received: "green",
  Recommended: "green", Acceptable: "sky", "Not suitable": "red", Active: "green", Archived: "slate",
};

export function Badge({ children, tone = "slate", className, dot }: { children: React.ReactNode; tone?: Tone; className?: string; dot?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset", TONES[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  );
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge tone={STATUS_TONE[status] ?? "slate"} className={className} dot>
      {status}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  return <Badge tone={STATUS_TONE[priority] ?? "slate"}>{priority}</Badge>;
}

// ── Source icon
const SOURCE_ICON: Record<string, React.ElementType> = { Website: Globe, Email: Mail, WhatsApp: MessageCircle, Telephone: Phone, Manual: PenLine, "Internal note": Users };
export function SourceLabel({ source, className }: { source: string; className?: string }) {
  const Icon = SOURCE_ICON[source] ?? PenLine;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-slate-600", className)}>
      <Icon className={cn("size-3.5", source === "WhatsApp" ? "text-emerald-600" : "text-slate-400")} />
      {source}
    </span>
  );
}

// ── Avatars
export function Avatar({ name, color, size = "sm", className }: { name: string; color?: string; size?: "xs" | "sm" | "md" | "lg"; className?: string }) {
  const s = { xs: "size-5 text-[9px]", sm: "size-7 text-[11px]", md: "size-9 text-xs", lg: "size-12 text-sm" }[size];
  return (
    <span className={cn("inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white ring-2 ring-white", s, className)} style={{ background: color ?? "#64748b" }} title={name}>
      {initials(name)}
    </span>
  );
}

export function EmployeeAvatar({ id, size = "sm", withName, className, sub }: { id?: ID; size?: "xs" | "sm" | "md" | "lg"; withName?: boolean; className?: string; sub?: React.ReactNode }) {
  const emp = useApp((s) => s.employees.find((e) => e.id === id));
  if (!emp) return <span className="text-xs text-slate-400">Unassigned</span>;
  if (!withName) return <Avatar name={emp.name} color={emp.avatarColor} size={size} className={className} />;
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2", className)}>
      <Avatar name={emp.name} color={emp.avatarColor} size={size} />
      <span className="min-w-0">
        <span className="block truncate text-sm text-slate-800">{emp.name}</span>
        {sub && <span className="block truncate text-[11px] text-muted">{sub === true ? emp.title : sub}</span>}
      </span>
    </span>
  );
}

// ── Page header
export function PageHeader({ title, description, actions, className }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-5 flex flex-wrap items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SectionTitle({ children, action, className }: { children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-2 flex items-center justify-between gap-2", className)}>
      <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{children}</h4>
      {action}
    </div>
  );
}

// ── Empty state
export function EmptyState({ icon: Icon = Inbox, title, description, action, className }: { icon?: React.ElementType; title: string; description?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-10 text-center", className)}>
      <div className="mb-3 flex size-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <Icon className="size-5" />
      </div>
      <p className="text-sm font-medium text-slate-800">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-muted">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

// ── Search input
export function SearchInput({ value, onChange, placeholder = "Search…", className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-8" aria-label={placeholder} />
    </div>
  );
}

// ── Activity timeline
export function ActivityTimeline({ items, empty = "No activity recorded yet.", limit }: { items: Activity[]; empty?: string; limit?: number }) {
  const employees = useApp((s) => s.employees);
  const list = limit ? items.slice(0, limit) : items;
  if (!list.length) return <p className="py-4 text-center text-xs text-muted">{empty}</p>;
  return (
    <ol className="relative space-y-3 pl-5 before:absolute before:bottom-1 before:left-[7px] before:top-1 before:w-px before:bg-border">
      {list.map((a) => {
        const emp = employees.find((e) => e.id === a.actorId);
        const actor = a.actorId === "ai" ? "AI assistant" : a.actorId === "system" ? "System" : (emp?.name ?? "—");
        const Icon = a.actorId === "ai" ? Sparkles : a.actorId === "system" ? (a.kind === "simulated" ? Cog : Bot) : null;
        return (
          <li key={a.id} className="relative">
            <span className={cn("absolute -left-5 top-0.5 flex size-[15px] items-center justify-center rounded-full ring-4 ring-surface", a.actorId === "ai" ? "bg-accent-brand" : a.kind === "status" ? "bg-emerald-500" : a.kind === "simulated" ? "bg-violet-500" : "bg-slate-300")}>
              {Icon && <Icon className="size-2.5 text-white" />}
            </span>
            <p className="text-[13px] leading-snug text-slate-800">{a.text}</p>
            <p className="mt-0.5 text-[11px] text-muted" title={fmtDateTime(a.at)}>
              {actor} · {fmtRelative(a.at)}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

// ── KPI tile
export function Kpi({ label, value, sub, href, icon: Icon, tone, testId }: { label: string; value: React.ReactNode; sub?: React.ReactNode; href?: string; icon?: React.ElementType; tone?: "warn" | "good" | "bad"; testId?: string }) {
  const inner = (
    <div className={cn("group h-full rounded-lg border border-border bg-surface px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors", href && "hover:border-slate-300 hover:bg-slate-50/50")} data-testid={testId}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium leading-snug text-muted" title={label}>{label}</p>
        {Icon && <Icon className="size-4 shrink-0 text-slate-300 group-hover:text-slate-400" />}
      </div>
      <p className={cn("tabular mt-1.5 text-[22px] font-semibold leading-none tracking-tight text-slate-900", tone === "warn" && "text-amber-700", tone === "bad" && "text-red-700", tone === "good" && "text-emerald-700")}>{value}</p>
      {sub && <p className="mt-1.5 text-[11px] leading-snug text-muted">{sub}</p>}
    </div>
  );
  return href ? (
    <Link href={href} className="block h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 rounded-lg">
      {inner}
    </Link>
  ) : (
    inner
  );
}

// ── Brand marks
export function BrandLogo({ variant = "dark", compact, className }: { variant?: "dark" | "light"; compact?: boolean; className?: string }) {
  const light = variant === "light";
  if (branding.logo.src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={branding.logo.src} alt={branding.company.name} className={cn("h-8 w-auto", className)} />;
  }
  return (
    <div className={cn("flex items-center gap-2.5", className)} aria-label={`${branding.company.name}`}>
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md text-[13px] font-bold tracking-tight", light ? "bg-white text-brand" : "bg-brand text-white")}>
        {branding.logo.monogram}
      </span>
      {!compact && (
        <span className="leading-none">
          <span className={cn("block text-[13px] font-bold uppercase tracking-[0.12em]", light ? "text-white" : "text-brand")}>{branding.company.shortName}</span>
          <span className={cn("mt-1 block text-[10px] font-medium uppercase tracking-[0.2em]", light ? "text-white/55" : "text-slate-500")}>{branding.company.subName}</span>
        </span>
      )}
    </div>
  );
}

export function LuminaMark({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[11px]", light ? "text-white/60" : "text-slate-500", className)}>
      <svg viewBox="0 0 16 16" className="size-3" aria-hidden>
        <path d="M8 1 L10 6 L15 8 L10 10 L8 15 L6 10 L1 8 L6 6 Z" fill={branding.developer.gold} />
      </svg>
      <span>
        Powered by <span className="font-semibold" style={{ color: branding.developer.gold }}>Lumina Tech</span>
      </span>
    </span>
  );
}

export function InfoRow({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-4 py-1.5 text-sm", className)}>
      <span className="shrink-0 text-muted">{label}</span>
      <span className="min-w-0 text-right text-slate-800 [overflow-wrap:anywhere]">{value ?? "—"}</span>
    </div>
  );
}

export function DemoTag({ className, children = "Simulated" }: { className?: string; children?: React.ReactNode }) {
  return <span className={cn("inline-flex items-center rounded border border-dashed border-violet-300 bg-violet-50/60 px-1.5 py-px text-[10px] font-medium uppercase tracking-wide text-violet-700", className)}>{children}</span>;
}

/**
 * Shows which AI powers a feature: the live OpenAI model when the server has
 * a key configured, or a clear "not configured" warning.
 */
export function AIBadge({ model, className }: { model?: string; className?: string }) {
  const { loading, configured, model: live } = useAIStatus();
  if (model === SAMPLE_MODEL) return <DemoTag className={className}>{SAMPLE_MODEL}</DemoTag>;
  if (loading && !model) return null;
  if (!configured && !model)
    return (
      <span className={cn("inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-px text-[10px] font-medium uppercase tracking-wide text-amber-800", className)} title="Live AI is not available yet. Everything else works." data-testid="ai-badge" data-state="off">
        Live AI unavailable
      </span>
    );
  return (
    <span className={cn("inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-px text-[10px] font-medium tracking-wide text-emerald-800", className)} title="Generated by OpenAI on the server" data-testid="ai-badge" data-state="on">
      <Sparkles className="size-2.5" /> OpenAI · {model ?? live}
    </span>
  );
}

export function Notice({ tone = "slate", children, className }: { tone?: "slate" | "amber" | "red" | "green"; children: React.ReactNode; className?: string }) {
  const c = { slate: "border-border bg-slate-50 text-slate-700", amber: "border-amber-200 bg-amber-50 text-amber-900", red: "border-red-200 bg-red-50 text-red-800", green: "border-emerald-200 bg-emerald-50 text-emerald-900" }[tone];
  return <div className={cn("rounded-md border px-3 py-2 text-sm", c, className)}>{children}</div>;
}
export function Bullets({ items, className }: { items: string[]; className?: string }) {
  return <ul className={cn("space-y-1 text-sm text-slate-700", className)}>{items.map((x, i) => <li key={i} className="flex gap-2"><span className="mt-2 size-1 shrink-0 rounded-full bg-accent-brand" />{x}</li>)}</ul>;
}
