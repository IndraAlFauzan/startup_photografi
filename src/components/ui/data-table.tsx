"use client";
/**
 * Tabel data standar: header lengket, urutkan per kolom, atur kolom tampil, zebra, seleksi
 * (baris terpilih = biru lembut), klik/Enter pada baris membuka detail, paginasi 50 baris.
 */
import * as React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Columns3 } from "lucide-react";
import { Checkbox } from "./checkbox";
import { IconButton } from "./icon-button";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { cn } from "@/lib/utils";

export type Column<T> = {
  id: string;
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  sort?: (row: T) => number | string;
  align?: "left" | "right";
  className?: string;
  hideable?: boolean;
  defaultHidden?: boolean;
  width?: number;
};

type Props<T> = {
  rows: T[];
  columns: Column<T>[];
  getId: (row: T) => string;
  selection?: Set<string>;
  onSelectionChange?: (s: Set<string>) => void;
  onRowClick?: (row: T) => void;
  activeId?: string | null;
  empty?: React.ReactNode;
  pageSize?: number;
  initialSort?: { id: string; dir: "asc" | "desc" };
  label: string;
  toolbarRight?: React.ReactNode;
  rowTone?: (row: T) => "danger" | "warning" | undefined;
  dense?: boolean;
  storageKey?: string;
};

export function DataTable<T>({ rows, columns, getId, selection, onSelectionChange, onRowClick, activeId, empty, pageSize: initialPageSize = 50, initialSort, label, rowTone, storageKey }: Props<T>) {
  const [sort, setSort] = React.useState(initialSort);
  const [page, setPage] = React.useState(0);
  const [pageSize, setPageSize] = React.useState(initialPageSize);
  const [hidden, setHidden] = React.useState<Set<string>>(() => new Set(columns.filter((c) => c.defaultHidden).map((c) => c.id)));
  React.useEffect(() => {
    if (!storageKey) return;
    try { const v = localStorage.getItem("cols:" + storageKey); if (v) setHidden(new Set(JSON.parse(v))); } catch {}
  }, [storageKey]);
  const setHiddenPersist = (s: Set<string>) => { setHidden(s); if (storageKey) try { localStorage.setItem("cols:" + storageKey, JSON.stringify(Array.from(s))); } catch {} };

  const sorted = React.useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.id === sort.id);
    if (!col?.sort) return rows;
    const k = col.sort;
    return [...rows].sort((a, b) => { const x = k(a), y = k(b); const r = x < y ? -1 : x > y ? 1 : 0; return sort.dir === "asc" ? r : -r; });
  }, [rows, sort, columns]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  React.useEffect(() => { if (page >= pages) setPage(0); }, [pages, page]);
  const visibleRows = sorted.slice(page * pageSize, page * pageSize + pageSize);
  const cols = columns.filter((c) => !hidden.has(c.id));
  const selectable = !!selection && !!onSelectionChange;
  const pageIds = visibleRows.map(getId);
  const allOnPage = selectable && pageIds.length > 0 && pageIds.every((id) => selection!.has(id));
  const someOnPage = selectable && pageIds.some((id) => selection!.has(id));

  const toggleSort = (id: string) => setSort((s) => (s?.id === id ? (s.dir === "asc" ? { id, dir: "desc" } : undefined) : { id, dir: "asc" }));

  return (
    <div className="flex flex-col gap-2">
      {selectable && selection!.size > 0 && selection!.size < rows.length && allOnPage && rows.length > pageSize ? (
        <div className="rounded-md bg-info-bg px-3 py-1.5 text-xs text-info-fg">
          {selection!.size} baris di halaman ini dipilih.{" "}
          <button type="button" className="font-semibold underline" onClick={() => onSelectionChange!(new Set(rows.map(getId)))}>Pilih semua {rows.length} hasil filter</button>
        </div>
      ) : null}
      <div className="relative overflow-auto rounded-lg border border-line bg-surface max-h-[calc(100dvh-260px)] min-h-[200px]">
        <table className="w-full border-separate border-spacing-0 text-sm" aria-label={label}>
          <thead className="sticky top-0 z-10">
            <tr>
              {selectable ? (
                <th scope="col" className="h-9 w-10 border-b border-line bg-sunken pl-4 pr-1 text-left">
                  <Checkbox aria-label="Pilih semua di halaman ini" checked={allOnPage ? true : someOnPage ? "indeterminate" : false}
                    onCheckedChange={() => { const s = new Set(selection); if (allOnPage) pageIds.forEach((i) => s.delete(i)); else pageIds.forEach((i) => s.add(i)); onSelectionChange!(s); }} />
                </th>
              ) : null}
              {cols.map((c, i) => (
                <th key={c.id} scope="col" aria-sort={sort?.id === c.id ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                  style={c.width ? { minWidth: c.width } : undefined}
                  className={cn("h-9 whitespace-nowrap border-b border-line bg-sunken px-3 text-left text-xs font-medium text-ink-muted", i === 0 && !selectable && "pl-5", c.align === "right" && "text-right")}>
                  {c.sort ? (
                    <button type="button" onClick={() => toggleSort(c.id)} className={cn("group inline-flex items-center gap-1 rounded-xs hover:text-ink", c.align === "right" && "flex-row-reverse")}>
                      {c.header}
                      {sort?.id === c.id ? (sort.dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />) : <ArrowUpDown className="size-3 opacity-0 group-hover:opacity-60" />}
                    </button>
                  ) : c.header}
                </th>
              ))}
              <th scope="col" className="sticky right-0 h-9 w-10 border-b border-line bg-sunken pr-2 text-right">
                <ColumnMenu columns={columns} hidden={hidden} onChange={setHiddenPersist} />
              </th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.length === 0 ? (
              <tr><td colSpan={cols.length + 2} className="px-5 py-12 text-center text-sm text-ink-muted">{empty ?? "Tidak ada data yang cocok dengan filter."}</td></tr>
            ) : visibleRows.map((r, idx) => {
              const id = getId(r);
              const sel = selection?.has(id);
              const act = activeId === id;
              const tone = rowTone?.(r);
              return (
                <tr key={id}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={onRowClick ? (e) => { if ((e.target as HTMLElement).closest("button,a,input,[role=checkbox],[role=combobox],label")) return; onRowClick(r); } : undefined}
                  onKeyDown={onRowClick ? (e) => { if (e.key === "Enter" && e.target === e.currentTarget) onRowClick(r); } : undefined}
                  aria-selected={sel || act || undefined}
                  className={cn("group/row outline-none [&>td]:border-b [&>td]:border-line [&>td]:transition-colors [&>td]:duration-instant [&:last-child>td]:border-b-0",
                    idx % 2 === 1 && "[&>td]:bg-[color-mix(in_srgb,var(--sunken)_55%,var(--surface))]",
                    onRowClick && "cursor-pointer hover:[&>td]:bg-sunken focus-visible:[&>td]:bg-sunken",
                    (sel || act) && "[&>td]:!bg-info-bg",
                    act && "[&>td:first-child]:shadow-[inset_2px_0_0_var(--info-fg)]")}
                >
                  {selectable ? (
                    <td className="w-10 pl-4 pr-1 align-middle">
                      <Checkbox aria-label={`Pilih ${id}`} checked={!!sel} onCheckedChange={() => { const s = new Set(selection); if (s.has(id)) s.delete(id); else s.add(id); onSelectionChange!(s); }} />
                    </td>
                  ) : null}
                  {cols.map((c, i) => (
                    <td key={c.id} className={cn("h-11 whitespace-nowrap px-3 py-1.5 align-middle", i === 0 && !selectable && "pl-5", c.align === "right" && "tabular text-right", tone === "danger" && i === 0 && "shadow-[inset_2px_0_0_var(--danger-fg)]", c.className)}>{c.cell(r)}</td>
                  ))}
                  <td className="sticky right-0 w-10" />
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-ink-muted">
        <span className="tabular">
          {rows.length === 0 ? "0 baris" : `${page * pageSize + 1}–${Math.min(rows.length, (page + 1) * pageSize)} dari ${rows.length.toLocaleString("id-ID")} baris`}
          {selection && selection.size ? ` · ${selection.size} dipilih` : ""}
        </span>
        <div className="flex items-center gap-1">
          <label className="mr-2 flex items-center gap-1.5">Baris per halaman
            <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }} className="h-6 rounded-sm border border-line-strong bg-surface px-1 text-xs">{[25, 50, 100, 200].map((n) => <option key={n} value={n}>{n}</option>)}</select>
          </label>
            <IconButton size="sm" label="Halaman sebelumnya" icon={<ChevronLeft />} disabled={page === 0} onClick={() => setPage((p) => p - 1)} />
            <span className="tabular px-1">{page + 1} / {pages}</span>
            <IconButton size="sm" label="Halaman berikutnya" icon={<ChevronRight />} disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} />
        </div>
      </div>
    </div>
  );
}

function ColumnMenu<T>({ columns, hidden, onChange }: { columns: Column<T>[]; hidden: Set<string>; onChange: (s: Set<string>) => void }) {
  const hideable = columns.filter((c) => c.hideable !== false);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <IconButton size="sm" label="Atur kolom" icon={<Columns3 />} />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-60 p-1">
        <div className="px-2 pb-1 pt-1.5 text-2xs font-medium text-ink-subtle">Kolom yang ditampilkan</div>
        {hideable.map((c) => (
          <label key={c.id} className="flex h-control-sm cursor-pointer items-center gap-2 rounded-sm px-2 text-sm hover:bg-sunken">
            <Checkbox checked={!hidden.has(c.id)} onCheckedChange={() => { const s = new Set(hidden); if (s.has(c.id)) s.delete(c.id); else s.add(c.id); onChange(s); }} />
            {c.header}
          </label>
        ))}
        <button type="button" onClick={() => onChange(new Set(columns.filter((c) => c.defaultHidden).map((c) => c.id)))} className="mt-1 w-full rounded-sm px-2 py-1.5 text-left text-xs text-ink-muted hover:bg-sunken hover:text-ink">Kembalikan bawaan</button>
      </PopoverContent>
    </Popover>
  );
}
