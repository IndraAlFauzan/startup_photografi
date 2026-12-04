"use client";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, MapPin, X } from "lucide-react";
import { Container, Eyebrow, Reveal } from "@/components/site/kit";
import { PackageCard } from "@/components/site/package-card";
import { useDB } from "@/data/store";
import { regionsWithService } from "@/domain/booking-engine";
import { SERVICE_COPY } from "@/lib/photos";
import type { ServiceType } from "@/domain/types";
import { cn } from "@/lib/utils";

const SERVICES: ServiceType[] = ["Wisuda", "Prewedding", "Wedding", "Couple", "Family", "Personal", "Event"];

export default function PaketPage() {
  return <React.Suspense fallback={null}><Paket /></React.Suspense>;
}

function Paket() {
  const { db, ix } = useDB();
  const sp = useSearchParams();
  const router = useRouter();
  const services = SERVICES.filter((s) => db.packages.some((p) => p.active && !p.eventId && p.service === s));
  const svc = services.find((s) => s === sp.get("svc"));
  const city = sp.get("city") && ix.region.get(sp.get("city")!) ? sp.get("city")! : "";
  const set = (k: string, v?: string) => { const q = new URLSearchParams(sp.toString()); if (v) q.set(k, v); else q.delete(k); router.replace(`/site/paket${q.size ? "?" + q : ""}`, { scroll: false }); };
  const regions = regionsWithService(db, ix);
  const groups = (svc ? [svc] : services).map((s) => ({ s, pkgs: db.packages.filter((p) => p.active && !p.eventId && p.service === s) })).filter((g) => g.pkgs.length);
  const popular = new Set(groups.map((g) => g.pkgs.map((p) => [p.id, db.bookings.filter((b) => b.packageId === p.id).length] as const).sort((a, b) => b[1] - a[1])[0]?.[0]));
  const bookHref = (id: string) => `/site/booking?pkg=${id}${city ? `&city=${city}` : ""}`;
  return (
    <div className="pb-8 pt-12 md:pt-16">
      <Container>
        <Eyebrow>Paket & harga</Eyebrow>
        <h1 className="reveal mt-3 max-w-3xl font-display text-[clamp(2.25rem,5vw,3.75rem)] font-medium leading-[1.03]">Semua paket, harga jelas di depan.</h1>
        <p className="reveal mt-4 max-w-2xl text-[15px] leading-relaxed text-[var(--s-muted)] [animation-delay:80ms]">Pilih jenis sesi, lalu pilih kotamu untuk melihat harga pasti. Lokasi pemotretan kamu tentukan sendiri saat booking. Promo yang berlaku sudah dihitung.</p>
      </Container>

      {/* Filter menempel saat discroll */}
      <div className="sticky top-[72px] z-30 mt-8 border-y border-[var(--s-line)] bg-white/95 backdrop-blur">
        <Container className="flex flex-col gap-3 py-3 md:flex-row md:items-center">
          <div role="tablist" aria-label="Jenis sesi" className="-mx-5 flex flex-1 gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
            {[undefined, ...services].map((s) => (
              <button key={s ?? "all"} role="tab" aria-selected={svc === s} type="button" onClick={() => set("svc", s)} className={cn("h-9 shrink-0 rounded-full px-4 text-sm font-medium transition-colors duration-300", svc === s ? "bg-[var(--s-ink)] text-white" : "ring-1 ring-[var(--s-line)] hover:ring-[var(--s-ink)]")}>{s ? SERVICE_COPY[s].title : "Semua"}</button>
            ))}
          </div>
          <label className="flex shrink-0 items-center gap-2 text-sm">
            <MapPin className="size-4 text-[var(--s-muted)]" /><span className="text-[var(--s-muted)]">Harga untuk</span>
            <select value={city} onChange={(e) => set("city", e.target.value || undefined)} className="h-9 rounded-full border border-[var(--s-line)] bg-white px-3 font-medium outline-none focus:border-[var(--s-ink)]">
              <option value="">semua kota (mulai dari)</option>
              {regions.map((r) => <option key={r.id} value={r.id}>{r.city}</option>)}
            </select>
          </label>
        </Container>
      </div>

      <Container key={`${svc}-${city}`}>
        {groups.map(({ s, pkgs }) => (
          <section key={s} className="pt-12" aria-labelledby={`g-${s}`}>
            {!svc ? <h2 id={`g-${s}`} className="mb-5 font-display text-3xl">{SERVICE_COPY[s].title}<span className="ml-3 font-sans text-sm text-[var(--s-muted)]">{SERVICE_COPY[s].line}</span></h2> : <h2 id={`g-${s}`} className="sr-only">{SERVICE_COPY[s].title}</h2>}
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {pkgs.map((p, i) => <Reveal key={p.id} delay={i * 80}><PackageCard p={p} regionId={city || undefined} popular={popular.has(p.id) && pkgs.length > 1} href={bookHref(p.id)} /></Reveal>)}
            </div>
          </section>
        ))}

        <section className="mt-16 grid gap-6 rounded-3xl bg-[var(--s-soft)] p-6 md:grid-cols-2 md:p-10">
          <div>
            <h2 className="font-display text-2xl">Sudah termasuk</h2>
            <ul className="mt-4 space-y-2 text-sm">{["Fotografer lokal di kotamu", "File resolusi penuh lewat Google Drive pribadi", "Foto edit sesuai jumlah di paket", "Halaman tracking: jadwal, progres editing, pembayaran", `DP ${db.settings.booking.dpPercent}% untuk mengunci jadwal`].map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-[var(--s-accent)]" />{x}</li>)}</ul>
          </div>
          <div>
            <h2 className="font-display text-2xl">Belum termasuk</h2>
            <ul className="mt-4 space-y-2 text-sm">{["Tiket masuk atau izin lokasi (bila ada)", "Sewa kostum, properti, atau MUA", "Tambahan di luar paket — bisa dipilih saat booking"].map((x) => <li key={x} className="flex gap-2"><X className="mt-0.5 size-4 shrink-0 text-[var(--s-muted)]" />{x}</li>)}</ul>
            <p className="mt-4 text-xs text-[var(--s-muted)]">Tambahan: {db.addOns.filter((a) => a.active).map((a) => a.name.toLowerCase()).join(", ")}.</p>
          </div>
        </section>
      </Container>
    </div>
  );
}
