"use client";
import { useRouter } from "next/navigation";
import { CheckCheck } from "lucide-react";
import { useApp } from "@/lib/store";
import { Button, Card } from "@/components/ui/primitives";
import { EmptyState, PageHeader } from "@/components/shared";
import { cn, fmtRelative } from "@/lib/utils";

export default function NotificationsPage() {
  const s = useApp(), router = useRouter(); const list = s.notifications.filter((n) => !n.roles || n.roles.includes(s.session.role));
  return <div><PageHeader title="Notifications" description="In-app alerts for your role" actions={<Button variant="outline" size="sm" disabled={!list.some((n) => !n.read)} onClick={() => s.readAllNotifications()}><CheckCheck /> Mark all as read</Button>} /><Card>{list.length ? <ul className="divide-y divide-border">{list.map((n) => <li key={n.id}><button className="flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left hover:bg-slate-50" onClick={() => { s.readNotification(n.id); if (n.href) router.push(n.href); }}><span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-slate-200" : "bg-accent-brand")} /><span className="min-w-0 flex-1"><span className={cn("block text-sm", !n.read && "font-semibold")}>{n.title}</span><span className="block text-xs text-muted">{n.body}</span></span><span className="text-xs text-muted">{fmtRelative(n.at)}</span></button></li>)}</ul> : <EmptyState title="No notifications" />}</Card></div>;
}
