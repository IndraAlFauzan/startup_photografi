"use client";
import * as React from "react";
import { Container, Eyebrow, SButton } from "@/components/site/kit";
import { Gallery } from "@/components/site/gallery";
import { PHOTOS, SERVICE_COPY } from "@/lib/photos";
import { useDB } from "@/data/store";
import { cn } from "@/lib/utils";
import type { ServiceType } from "@/domain/types";

export default function Portfolio() {
  const { db } = useDB();
  // Kategori mengikuti koleksi portfolio yang dipublikasikan di admin (Katalog → Portfolio).
  const published = db.portfolio.filter((p) => p.status === "Published").sort((a, b) => a.order - b.order).map((p) => p.category);
  const cats = Array.from(new Set(published)).filter((c) => PHOTOS.some((p) => p.tags.includes(c)));
  const [cat, setCat] = React.useState<ServiceType | "all">("all");
  const list = PHOTOS.filter((p) => (cat === "all" ? p.tags.some((t) => cats.includes(t as ServiceType)) : p.tags.includes(cat)));
  return (
    <div className="pb-8 pt-12 md:pt-16">
      <Container>
        <Eyebrow>Portfolio</Eyebrow>
        <h1 className="mt-3 max-w-3xl font-display text-[clamp(2.25rem,5vw,4rem)] font-medium leading-[1.02]">Momen nyata, cahaya alami, dan cerita yang jujur.</h1>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[var(--s-muted)]">Contoh gaya foto untuk setiap layanan. Ketuk foto untuk memperbesar. Kredit fotografer tercantum pada tiap foto.</p>
        <div role="tablist" aria-label="Kategori" className="-mx-5 mt-8 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:px-0">
          {(["all", ...cats] as const).map((c) => (
            <button key={c} role="tab" aria-selected={cat === c} type="button" onClick={() => setCat(c)} className={cn("h-10 shrink-0 rounded-full px-4 text-sm font-medium transition-colors", cat === c ? "bg-[var(--s-ink)] text-white" : "bg-[var(--s-card)] ring-1 ring-[var(--s-line)] hover:ring-[var(--s-ink)]")}>
              {c === "all" ? "Semua" : SERVICE_COPY[c].title}<span className="ml-1.5 opacity-60">{c === "all" ? PHOTOS.filter((p) => p.tags.some((t) => cats.includes(t as ServiceType))).length : PHOTOS.filter((p) => p.tags.includes(c)).length}</span>
            </button>
          ))}
        </div>
        <div className="mt-6"><Gallery key={cat} photos={list} cols="columns-2 md:columns-3 lg:columns-4" /></div>
        <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-3xl bg-[var(--s-card)] p-8 ring-1 ring-[var(--s-line)] md:flex-row md:items-center">
          <div><div className="font-display text-2xl">Suka gayanya?</div><p className="mt-1 text-sm text-[var(--s-muted)]">Cek jadwal yang masih tersedia di kotamu.</p></div>
          <SButton href={cat === "all" ? "/site/booking" : `/site/booking?svc=${cat}`} size="lg">Booking {cat === "all" ? "sesi" : SERVICE_COPY[cat].title.toLowerCase()}</SButton>
        </div>
      </Container>
    </div>
  );
}
