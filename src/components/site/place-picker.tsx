"use client";
import * as React from "react";
import { MapPin } from "lucide-react";
import { useDB } from "@/data/store";
import { regionsWithService } from "@/domain/booking-engine";
import { regionLabel } from "@/domain/types";
import { useSiteCity } from "./use-city";
import { SButton } from "./kit";
import { cn } from "@/lib/utils";

const sel = "h-12 w-full rounded-xl border border-[var(--s-line)] bg-white px-4 text-[15px] outline-none transition-colors focus:border-[var(--s-ink)] disabled:bg-[var(--s-soft)] disabled:text-[#b9b5ae]";

/** Provinsi → Kota/Kabupaten (hanya wilayah yang sudah dilayani). */
export function PlaceSelect({ value, onChange, className }: { value: string; onChange: (regionId: string) => void; className?: string }) {
  const { db, ix, v } = useDB();
  const regions = React.useMemo(() => regionsWithService(db, ix), [v]); // eslint-disable-line react-hooks/exhaustive-deps
  const provinces = Array.from(new Set(regions.map((r) => r.province)));
  const [prov, setProv] = React.useState(value ? ix.region.get(value)?.province ?? "" : "");
  React.useEffect(() => { if (value) setProv(ix.region.get(value)?.province ?? ""); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const cities = regions.filter((r) => r.province === prov);
  return (
    <div className={cn("grid gap-3 sm:grid-cols-2", className)}>
      <label className="grid gap-1.5 text-sm font-medium">Provinsi
        <select className={sel} value={prov} onChange={(e) => { setProv(e.target.value); const only = regions.filter((r) => r.province === e.target.value); onChange(only.length === 1 ? only[0]!.id : ""); }}>
          <option value="">Pilih provinsi…</option>
          {provinces.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
      <label className="grid gap-1.5 text-sm font-medium">Kota / Kabupaten
        <select className={sel} value={value} disabled={!prov} onChange={(e) => onChange(e.target.value)}>
          <option value="">{prov ? "Pilih kota/kabupaten…" : "Pilih provinsi dulu"}</option>
          {cities.map((r) => <option key={r.id} value={r.id}>{regionLabel(r)}</option>)}
        </select>
      </label>
    </div>
  );
}

/** Paket baru ditampilkan setelah pengunjung memilih tempat, karena harga paket mengikuti kota/kabupaten. */
export function PlaceGate({ children, compact }: { children: React.ReactNode; compact?: boolean }) {
  const { ix } = useDB();
  const [city, setCity] = useSiteCity();
  const [draft, setDraft] = React.useState("");
  const [editing, setEditing] = React.useState(false);
  const r = city ? ix.region.get(city) : undefined;
  if (!r || editing) return (
    <div className={cn("pop rounded-3xl bg-[var(--s-soft)] p-6 md:p-10", compact && "md:p-8")}>
      <div className="flex items-center gap-2 text-sm font-semibold text-[var(--s-accent)]"><MapPin className="size-4" />Langkah 1 dari 2</div>
      <h3 className="mt-2 font-display text-[clamp(1.5rem,3vw,2.25rem)] leading-tight">Di mana sesi fotomu?</h3>
      <p className="mt-2 max-w-xl text-[15px] text-[var(--s-muted)]">Harga paket mengikuti kota/kabupaten. Pilih tempatnya dulu, lalu kamu akan melihat paket beserta harga pastinya.</p>
      <PlaceSelect value={draft || city} onChange={setDraft} className="mt-6 max-w-2xl" />
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <SButton size="lg" disabled={!(draft || city)} onClick={() => { setCity(draft || city); setEditing(false); }}>Lihat paket & harga</SButton>
        {editing ? <button type="button" onClick={() => setEditing(false)} className="text-sm underline underline-offset-4">Batal</button> : null}
      </div>
    </div>
  );
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-[var(--s-soft)] px-5 py-3 text-sm">
        <MapPin className="size-4 text-[var(--s-accent)]" />
        <span>Harga untuk <b>{regionLabel(r)}</b>, {r.province}</span>
        <button type="button" onClick={() => { setDraft(city); setEditing(true); }} className="ml-auto font-medium underline underline-offset-4">Ganti tempat</button>
      </div>
      {children}
    </>
  );
}
