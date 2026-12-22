"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Download } from "lucide-react";
import { Button, Card, NativeSelect, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { EmptyState, SearchInput } from "@/components/shared";
import { cn, downloadCsv } from "@/lib/utils";

export interface Column<T> { key: string; header: string; cell: (r: T) => React.ReactNode; sort?: (r: T) => string | number; csv?: (r: T) => string | number | undefined; right?: boolean; className?: string }
export interface Filter<T> { key: string; label: string; options: string[]; get: (r: T) => string | string[] }
interface Props<T> {
  rows: T[]; columns: Column<T>[]; search?: (r: T) => string; searchPlaceholder?: string; filters?: Filter<T>[]; initial?: Record<string, string | undefined>;
  href?: (r: T) => string; onRow?: (r: T) => void; exportName?: string; toolbar?: React.ReactNode; empty?: string; pageSize?: number; testId?: string; bare?: boolean; defaultSort?: { key: string; desc?: boolean }; rowClass?: (r: T) => string | undefined;
}
/** Searchable, filterable, sortable, exportable table used by every module. */
export function DataTable<T extends { id: string }>({ rows, columns, search, searchPlaceholder, filters = [], initial = {}, href, onRow, exportName, toolbar, empty = "No matching records", pageSize = 12, testId, bare, defaultSort, rowClass }: Props<T>) {
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [f, setF] = React.useState<Record<string, string>>(() => Object.fromEntries(Object.entries(initial).filter(([, v]) => v)) as Record<string, string>);
  const [sort, setSort] = React.useState(defaultSort);
  const [page, setPage] = React.useState(0);
  const view = React.useMemo(() => {
    const t = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let out = rows.filter((r) => t.every((w) => (search?.(r) ?? "").toLowerCase().includes(w)) && filters.every((x) => { const v = f[x.key]; if (!v) return true; const g = x.get(r); return Array.isArray(g) ? g.includes(v) : g === v; }));
    const c = columns.find((x) => x.key === sort?.key);
    if (c?.sort) out = [...out].sort((a, b) => { const x = c.sort!(a), y = c.sort!(b); return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * (sort?.desc ? -1 : 1); });
    return out;
  }, [rows, q, f, sort, columns, filters, search]);
  const pages = Math.max(1, Math.ceil(view.length / pageSize)), p = Math.min(page, pages - 1);
  const click = (r: T) => (onRow ? onRow(r) : href && router.push(href(r)));
  const Wrap = bare ? "div" : Card;
  return (
    <Wrap data-testid={testId}>
      {(search || filters.length > 0 || toolbar || exportName) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          {search && <SearchInput value={q} onChange={(v) => (setQ(v), setPage(0))} placeholder={searchPlaceholder} className="w-full sm:w-64" />}
          {filters.map((x) => (
            <NativeSelect key={x.key} aria-label={x.label} value={f[x.key] ?? ""} onChange={(e) => (setF({ ...f, [x.key]: e.target.value }), setPage(0))} className="w-auto max-w-[210px]">
              <option value="">{x.label}: all</option>
              {x.options.map((o) => <option key={o}>{o}</option>)}
            </NativeSelect>
          ))}
          <div className="ml-auto flex items-center gap-2">
            {toolbar}
            {exportName && <Button variant="outline" size="sm" onClick={() => downloadCsv(`${exportName}.csv`, [columns.filter((c) => c.csv).map((c) => c.header), ...view.map((r) => columns.filter((c) => c.csv).map((c) => c.csv!(r)))])}><Download /> CSV</Button>}
          </div>
        </div>
      )}
      {view.length ? (
        <Table>
          <THead><TR>{columns.map((c) => (
            <TH key={c.key} className={cn("first:pl-4 last:pr-4", c.right && "text-right", c.className)} aria-sort={sort?.key === c.key ? (sort.desc ? "descending" : "ascending") : undefined}>
              {c.sort ? <button className={cn("inline-flex cursor-pointer items-center gap-1 uppercase tracking-wide hover:text-slate-800", c.right && "flex-row-reverse")} onClick={() => setSort(sort?.key === c.key ? { key: c.key, desc: !sort.desc } : { key: c.key })}>{c.header}{sort?.key === c.key ? (sort.desc ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />) : <ChevronsUpDown className="size-3 opacity-40" />}</button> : c.header}
            </TH>))}</TR></THead>
          <TBody>
            {view.slice(p * pageSize, (p + 1) * pageSize).map((r) => (
              <TR key={r.id} data-testid="row" tabIndex={href || onRow ? 0 : undefined} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) click(r); }} className={cn((href || onRow) && "cursor-pointer hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none", rowClass?.(r))} onClick={(e) => { if (!(e.target as HTMLElement).closest("button,a,input,select,label")) click(r); }}>
                {columns.map((c) => <TD key={c.key} className={cn("first:pl-4 last:pr-4", c.right && "tabular text-right", c.className)}>{c.cell(r)}</TD>)}
              </TR>
            ))}
          </TBody>
        </Table>
      ) : <EmptyState title={empty} description={q || Object.values(f).some(Boolean) ? "Change the search or filters." : undefined} />}
      {view.length > pageSize && (
        <div className="flex items-center justify-between border-t border-border px-4 py-2 text-xs text-muted">
          <span className="tabular">{p * pageSize + 1}–{Math.min(view.length, (p + 1) * pageSize)} of {view.length}</span>
          <span className="flex items-center gap-1"><Button size="xs" variant="ghost" disabled={!p} onClick={() => setPage(p - 1)} aria-label="Previous page"><ChevronLeft /></Button><span className="tabular">Page {p + 1} of {pages}</span><Button size="xs" variant="ghost" disabled={p >= pages - 1} onClick={() => setPage(p + 1)} aria-label="Next page"><ChevronRight /></Button></span>
        </div>
      )}
    </Wrap>
  );
}
/** Two-line table cell. */
export const Two = ({ a, b }: { a: React.ReactNode; b?: React.ReactNode }) => <div className="min-w-0"><p className="max-w-[320px] truncate font-medium text-slate-900">{a}</p>{b && <p className="max-w-[320px] truncate text-xs text-muted">{b}</p>}</div>;
