"use client";
import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, Calculator, ClipboardPen, FileSearch, Headphones, PackageSearch, ShoppingCart } from "lucide-react";
import { useApp } from "@/lib/store";
import { usePermissions } from "@/lib/hooks";
import { useAIStatus } from "@/lib/ai/client";
import { ASSISTANTS } from "@/lib/data/assistants";
import type { AssistantKey } from "@/lib/types";
import { Card } from "@/components/ui/primitives";
import { AIBadge, DemoTag, Notice, PageHeader } from "@/components/shared";

const ICON: Record<AssistantKey, React.ElementType> = { sourcing: PackageSearch, estimating: Calculator, procurement: ShoppingCart, business: BriefcaseBusiness, admin: ClipboardPen };
function T({ href, icon: Icon, name, purpose, foot, tag }: { href: string; icon: React.ElementType; name: string; purpose: string; foot: string; tag?: React.ReactNode }) { return <Link href={href} className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"><Card className="flex h-full flex-col p-4 transition-colors hover:border-slate-300"><div className="flex items-start justify-between"><span className="flex size-9 items-center justify-center rounded-md bg-brand text-white"><Icon className="size-4" /></span>{tag ?? <AIBadge />}</div><p className="mt-3 text-sm font-semibold">{name}</p><p className="mt-1 flex-1 text-sm text-slate-600">{purpose}</p><p className="mt-3 flex items-center justify-between border-t border-border pt-3 text-xs text-muted">{foot}<ArrowRight className="size-3.5" /></p></Card></Link>; }
export default function AssistantsPage() {
  const chats = useApp((s) => s.chats), calls = useApp((s) => s.calls), { can } = usePermissions(), st = useAIStatus();
  return <div className="space-y-4"><PageHeader className="mb-4" title="AI Assistants" description="Work with your own records in plain language" />{!st.loading && !st.configured && <Notice tone="amber">Live AI is not available on this deployment yet. All other features work normally.</Notice>}
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{(Object.keys(ASSISTANTS) as AssistantKey[]).filter((k) => can(ASSISTANTS[k].module)).map((k) => <T key={k} href={`/assistants/${k}`} icon={ICON[k]} name={ASSISTANTS[k].name} purpose={ASSISTANTS[k].purpose} foot={chats[k].length ? `${chats[k].length} messages` : ASSISTANTS[k].context} />)}<T href="/assistants/documents" icon={FileSearch} name="AI Document Assistant" purpose="Summarises PDF, Word, CSV and Excel files and prepares structured records for review." foot="Uploaded and sample documents" /><T href="/assistants/receptionist" icon={Headphones} name="Visual AI receptionist" purpose="Shows how voice AI could capture calls. No real call is made." foot={`${calls.length} saved call${calls.length === 1 ? "" : "s"}`} tag={<DemoTag>Visual simulation</DemoTag>} /></div></div>;
}
