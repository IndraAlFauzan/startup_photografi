"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { ymdIn } from "@/lib/format";

export const dayMs = (ymd: string) => Date.parse(ymd + "T05:00:00Z"); // 12.00 WIB pada tanggal tsb
export function DateNav({ value, onChange, step = 1, now, label }: { value: string; onChange: (v: string) => void; step?: number; now: number; label?: string }) {
  const move = (n: number) => onChange(ymdIn(dayMs(value) + n * step * 86_400_000, "Asia/Jakarta"));
  return (
    <div className="flex items-center gap-1">
      <IconButton variant="secondary" label="Sebelumnya" icon={<ChevronLeft />} onClick={() => move(-1)} />
      <Input type="date" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} className="w-[150px]" aria-label={label ?? "Tanggal"} />
      <IconButton variant="secondary" label="Berikutnya" icon={<ChevronRight />} onClick={() => move(1)} />
      <Button variant="ghost" onClick={() => onChange(ymdIn(now, "Asia/Jakarta"))}>Hari ini</Button>
    </div>
  );
}
