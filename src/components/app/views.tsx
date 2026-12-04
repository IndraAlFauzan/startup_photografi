"use client";
import * as React from "react";
import { cn } from "@/lib/utils";

/** Deret "saved views" dengan jumlah. Bisa di-scroll horizontal di layar sempit. */
export function ViewChips<T extends string>({ views, value, onChange, label = "Tampilan tersimpan" }: { views: { id: T; label: string; count?: number; tone?: "danger" | "warning" }[]; value: T; onChange: (v: T) => void; label?: string }) {
  return (
    <div role="tablist" aria-label={label} className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 scrollbar-none">
      {views.map((v) => {
        const active = v.id === value;
        return (
          <button key={v.id} type="button" role="tab" aria-selected={active} onClick={() => onChange(v.id)}
            className={cn("inline-flex h-control-sm shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors duration-instant",
              active ? "border-ink bg-ink text-bg" : "border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink")}>
            {v.label}
            {v.count !== undefined ? <span className={cn("tabular rounded-sm px-1 text-2xs", active ? "bg-white/20" : v.count && v.tone === "danger" ? "bg-danger-bg text-danger-fg" : v.count && v.tone === "warning" ? "bg-warning-bg text-warning-fg" : "text-ink-subtle")}>{v.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/** Bar aksi massal yang muncul saat ada baris terpilih. */
export function BulkBar({ count, onClear, children }: { count: number; onClear: () => void; children: React.ReactNode }) {
  if (!count) return null;
  return (
    <div className="sticky top-2 z-20 flex flex-wrap items-center gap-2 rounded-lg border border-info-fg/30 bg-info-bg px-3 py-2 shadow-popover" role="region" aria-label="Aksi untuk baris terpilih">
      <span className="tabular text-sm font-semibold text-info-fg">{count} dipilih</span>
      <span className="mx-1 h-4 w-px bg-info-fg/30" />
      {children}
      <button type="button" onClick={onClear} className="ml-auto text-xs font-medium text-info-fg hover:underline">Batal pilih</button>
    </div>
  );
}
