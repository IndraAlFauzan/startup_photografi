"use client";
import * as React from "react";
import { Check, Clock, Images, Sparkles, Users } from "lucide-react";
import { DiscountBadge, Photo, SButton, rp, rpShort as rpK } from "./kit";
import { useDB, useNow } from "@/data/store";
import { bestPromo, packagePrice, ymdLocal } from "@/domain/booking-engine";
import { PHOTOS, SERVICE_COPY, SERVICE_COVER } from "@/lib/photos";
import { regionLabel, type Package } from "@/domain/types";
import { cn } from "@/lib/utils";

/** Foto sampul berbeda per paket (diambil dari portfolio layanan yang sama). */
export const packageCover = (p: Package) => {
  const list = PHOTOS.filter((x) => x.tags.includes(p.service));
  const n = Number(p.id.replace(/\D/g, "")) || 0;
  return list.length ? list[n % list.length]!.id : SERVICE_COVER[p.service];
};

/** Harga + promo terbaik yang berlaku hari ini untuk paket (opsional untuk kota tertentu). */
export function usePackageOffer(p: Package, regionId?: string, price?: number) {
  const { db, ix } = useDB();
  const t = useNow();
  const base = price ?? packagePrice(db, ix, p, regionId);
  // rentang harga antar kota, ditampilkan bila kota belum dipilih
  const all = p.locations.filter((l) => { const loc = ix.loc.get(l.locationId); return l.active && loc?.active && loc.type === "Lokasi pelanggan"; }).map((l) => l.price);
  const range = all.length ? [Math.min(...all), Math.max(...all)] as const : null;
  const promo = base ? bestPromo(db, p, base, ymdLocal(t, "Asia/Jakarta")) : null;
  return { base, promo, range };
}

/** Kartu paket dengan keterangan lengkap, isi paket, harga & diskon. */
export function PackageCard({ p, regionId, price, href, onPick, selected, popular, dark }: { p: Package; regionId?: string; price?: number; href?: string; onPick?: () => void; selected?: boolean; popular?: boolean; dark?: boolean }) {
  const { base, promo, range } = usePackageOffer(p, regionId, price);
  const { ix } = useDB();
  const region = regionId ? ix.region.get(regionId) : undefined;
  const exact = !!regionId || price !== undefined;
  const show = useDB().db.settings.website.showPrices;
  const after = base && promo ? base - promo.discount : base;
  const muted = dark ? "text-white/65" : "text-[var(--s-muted)]";
  return (
    <article className={cn("lift group flex flex-col overflow-hidden rounded-3xl", dark ? "bg-[var(--s-ink)] text-white" : "bg-[var(--s-card)] ring-1 ring-[var(--s-line)]", selected && "ring-2 ring-[var(--s-ink)]")}>
      <div className="relative">
        <Photo id={packageCover(p)} alt={p.name} w={800} sizes="(min-width:768px) 33vw, 100vw" className="aspect-[16/10] [&_img]:transition-transform [&_img]:duration-700 group-hover:[&_img]:scale-110" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {promo ? <DiscountBadge className="pop">{promo.promo.type === "percent" ? `Diskon ${promo.promo.value}%` : `Hemat ${rp(promo.discount)}`}</DiscountBadge> : null}
          {popular ? <span className="rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-[var(--s-ink)]">Paling dipilih</span> : null}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <span className="text-sm font-semibold text-[var(--s-accent)]" style={dark ? { color: "#9fd3c7" } : undefined}>{SERVICE_COPY[p.service].title}</span>
        <h3 className="mt-1 font-display text-2xl leading-tight">{p.name}</h3>
        <p className={cn("mt-2 text-sm leading-relaxed", muted)}>{p.description}</p>
        <dl className={cn("mt-4 grid grid-cols-2 gap-2 text-sm", dark ? "text-white/85" : "")}>
          <div className="flex items-center gap-2"><Clock className={cn("size-4", muted)} /><dd>{p.durationMin >= 120 ? `${p.durationMin / 60} jam` : `${p.durationMin} menit`}</dd></div>
          <div className="flex items-center gap-2"><Users className={cn("size-4", muted)} /><dd>{p.photographers} fotografer</dd></div>
          <div className="flex items-center gap-2"><Images className={cn("size-4", muted)} /><dd>{p.photos} file foto</dd></div>
          <div className="flex items-center gap-2"><Sparkles className={cn("size-4", muted)} /><dd>{p.edited} diedit · {p.etaDays} hari</dd></div>
        </dl>
        <ul className={cn("mt-4 space-y-1.5 border-t pt-4 text-sm", dark ? "border-white/15 text-white/85" : "border-[var(--s-line)]")}>
          {p.facilities.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-[var(--s-accent)]" style={dark ? { color: "#9fd3c7" } : undefined} />{f}</li>)}
        </ul>
        <div className="mt-auto pt-6">
          {show && base ? (
            <div className="mb-4">
              <span className={cn("text-xs", muted)}>{exact ? `Harga${region ? ` di ${regionLabel(region)}` : ""}` : "Mulai dari"}</span>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-display text-3xl">{rp(after!)}</span>
                {promo ? <span className={cn("text-sm line-through", muted)}>{rp(base)}</span> : null}
              </div>
              {!exact && range && range[1] > range[0] ? <span className={cn("block text-xs", muted)}>Harga pasti muncul setelah memilih kota/kabupaten.</span> : null}
              {promo ? <span className="text-xs text-[#d9442b]" style={dark ? { color: "#ff9b85" } : undefined}>Kode {promo.promo.code} otomatis terpasang · s/d {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(Date.parse(promo.promo.end + "T05:00:00Z"))}</span> : null}
            </div>
          ) : null}
          {onPick ? <SButton onClick={onPick} variant={dark ? "light" : "solid"} className="w-full">{selected ? "Dipilih" : "Pilih paket ini"}</SButton>
            : <SButton href={href ?? `/site/booking?pkg=${p.id}`} variant={dark ? "light" : "solid"} className="w-full">Pilih paket ini</SButton>}
        </div>
      </div>
    </article>
  );
}
