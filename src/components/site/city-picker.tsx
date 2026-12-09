"use client";
import * as React from "react";
import { MapPin } from "lucide-react";
import { useDB } from "@/data/store";
import { regionsWithService } from "@/domain/booking-engine";
import { useSiteCity } from "./use-city";
import { cn } from "@/lib/utils";

/** "Harga untuk: [kota]" — mengubah harga di semua kartu paket dan ikut terbawa ke booking. */
export function CityPicker({ className, highlight }: { className?: string; highlight?: boolean }) {
  const { db, ix, v } = useDB();
  const regions = React.useMemo(() => regionsWithService(db, ix), [v]); // eslint-disable-line react-hooks/exhaustive-deps
  const [city, setCity] = useSiteCity();
  return (
    <label className={cn("flex shrink-0 items-center gap-2 text-sm", className)}>
      <MapPin className="size-4 text-[var(--s-muted)]" /><span className="text-[var(--s-muted)]">Harga untuk</span>
      <select value={city} onChange={(e) => setCity(e.target.value)} className={cn("h-9 rounded-full border bg-white px-3 font-medium outline-none transition-shadow focus:border-[var(--s-ink)]", highlight && !city ? "border-[#d9442b] ring-4 ring-[#d9442b]/15" : "border-[var(--s-line)]")}>
        <option value="">pilih kotamu…</option>
        {regions.map((r) => <option key={r.id} value={r.id}>{r.city}</option>)}
      </select>
    </label>
  );
}
