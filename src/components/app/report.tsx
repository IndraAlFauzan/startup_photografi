"use client";
import * as React from "react";
import { Download } from "lucide-react";
import { Combobox } from "@/components/ui/combobox";
import { Button } from "@/components/ui/button";
import { useQuery } from "@/lib/query";
import { downloadCsv } from "@/lib/csv";

export const PERIODS = [{ value: "30", label: "30 hari terakhir" }, { value: "60", label: "60 hari terakhir" }, { value: "90", label: "90 hari terakhir" }];
export function usePeriod(now: number) {
  const q = useQuery();
  const days = Number(q.get("days", "30"));
  return { days, from: now - days * 86_400_000, to: now, control: <Combobox value={String(days)} onChange={(v) => q.set({ days: v === "30" ? null : v })} options={PERIODS} className="w-[190px]" aria-label="Periode" /> };
}
export function ExportButton({ name, header, rows }: { name: string; header: string[]; rows: (string | number)[][] }) {
  return <Button variant="ghost" onClick={() => downloadCsv(`${name}.csv`, header, rows)}><Download />Ekspor CSV</Button>;
}
/** Grafik kolom sederhana (SVG) dengan label angka — terbaca tanpa warna. */
export function Columns({ data, format = (n: number) => n.toLocaleString("id-ID"), height = 160 }: { data: { label: string; value: number }[]; format?: (n: number) => string; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end gap-1.5 overflow-x-auto pb-1" style={{ height: height + 40 }} role="img" aria-label={data.map((d) => `${d.label}: ${format(d.value)}`).join(", ")}>
      {data.map((d) => (
        <div key={d.label} className="flex min-w-[36px] flex-1 flex-col items-center gap-1">
          <span className="tabular text-2xs text-ink-muted">{format(d.value)}</span>
          <div className="w-full rounded-t-sm bg-accent" style={{ height: Math.max(2, (d.value / max) * height) }} />
          <span className="whitespace-nowrap text-2xs text-ink-muted">{d.label}</span>
        </div>
      ))}
    </div>
  );
}
