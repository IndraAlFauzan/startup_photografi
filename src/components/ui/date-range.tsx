"use client";
/** Date range picker: popover dengan dua input tanggal + pintasan. */
import * as React from "react";
import { CalendarRange, ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { Input } from "./field";
import { Button } from "./button";
import { cn } from "@/lib/utils";

const fmt = (s: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(new Date(s + "T05:00:00Z"));
export function DateRange({ label, from, to, onChange }: { label: string; from?: string | null; to?: string | null; onChange: (from: string | null, to: string | null) => void }) {
  const [open, setOpen] = React.useState(false);
  const [f, setF] = React.useState(from ?? "");
  const [t, setT] = React.useState(to ?? "");
  React.useEffect(() => { if (open) { setF(from ?? ""); setT(to ?? ""); } }, [open, from, to]);
  const active = !!(from || to);
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const shift = (d: number) => new Date(Date.parse(today) + d * 86_400_000).toISOString().slice(0, 10);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" aria-haspopup="dialog" className={cn("inline-flex h-control-md items-center gap-1.5 rounded-md border bg-surface pl-2.5 pr-2 text-sm shadow-button hover:border-ink-subtle", active ? "border-accent/40 bg-accent-soft" : "border-line-strong")}>
          <CalendarRange className="size-3.5 text-ink-subtle" /><span className="text-ink-muted">{label}{active ? ":" : ""}</span>
          {active ? <span className="font-medium">{from ? fmt(from) : "…"} – {to ? fmt(to) : "…"}</span> : null}
          <ChevronDown className="size-3.5 text-ink-subtle" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[300px] p-3">
        <div className="flex flex-wrap gap-1 pb-3">{[["7 hari terakhir", -7, 0], ["30 hari terakhir", -30, 0], ["7 hari ke depan", 0, 7]].map(([l, a, b]) => <button key={l as string} type="button" className="rounded-sm border border-line px-2 py-1 text-xs hover:border-line-strong" onClick={() => { setF(shift(a as number)); setT(shift(b as number)); }}>{l}</button>)}</div>
        <div className="grid grid-cols-2 gap-2"><Input type="date" aria-label="Dari" value={f} onChange={(e) => setF(e.target.value)} /><Input type="date" aria-label="Sampai" value={t} onChange={(e) => setT(e.target.value)} /></div>
        <div className="mt-3 flex justify-end gap-2"><Button size="sm" variant="ghost" onClick={() => { onChange(null, null); setOpen(false); }}>Hapus</Button><Button size="sm" variant="primary" onClick={() => { onChange(f || null, t || null); setOpen(false); }}>Terapkan</Button></div>
      </PopoverContent>
    </Popover>
  );
}
