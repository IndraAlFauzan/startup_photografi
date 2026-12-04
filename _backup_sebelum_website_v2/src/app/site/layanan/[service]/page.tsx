"use client";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, Clock, Images, Sparkles, Users } from "lucide-react";
import { Container, Eyebrow, H2, NotFound, Photo, SButton, SectionHead, rp, rpShort } from "@/components/site/kit";
import { Gallery } from "@/components/site/gallery";
import { useDB } from "@/data/store";
import { startingPrice, regionsWithService } from "@/domain/booking-engine";
import { byTag, SERVICE_COPY, SERVICE_COVER } from "@/lib/photos";
import type { ServiceType } from "@/domain/types";
import { TZ_LABEL } from "@/domain/types";

export default function Layanan() {
  const { db, ix } = useDB();
  const raw = String(useParams().service ?? "");
  const svc = (Object.keys(SERVICE_COPY) as ServiceType[]).find((s) => s.toLowerCase() === raw.toLowerCase());
  if (!svc) return <NotFound />;
  const copy = SERVICE_COPY[svc];
  const pkgs = db.packages.filter((p) => p.active && p.service === svc && !p.eventId);
  const cities = regionsWithService(db, ix).map((r) => ({ r, from: startingPrice(db, ix, svc, r.id) })).filter((x) => x.from !== null);
  const photos = byTag(svc);
  const from = startingPrice(db, ix, svc);
  return (
    <>
      <section className="relative overflow-hidden">
        <Container className="grid items-end gap-8 pb-12 pt-12 md:grid-cols-[1.1fr_1fr] md:pt-16">
          <div>
            <nav aria-label="Breadcrumb" className="text-sm text-[var(--s-muted)]"><Link href="/site" className="hover:text-[var(--s-ink)]">Beranda</Link> / <span>Layanan</span></nav>
            <h1 className="mt-4 font-display text-[clamp(2.5rem,6vw,4.75rem)] font-medium leading-[1]">Foto {copy.title.toLowerCase()}</h1>
            <p className="mt-4 max-w-lg text-[17px] leading-relaxed text-[var(--s-muted)]">{copy.line} Ditangani fotografer lokal di {cities.length} kota.</p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <SButton href={`/site/booking?svc=${svc}`} size="lg">Cek jadwal & harga</SButton>
              {from ? <span className="text-sm text-[var(--s-muted)]">Mulai <span className="font-display text-xl text-[var(--s-ink)]">{rp(from)}</span></span> : null}
            </div>
          </div>
          <Photo id={SERVICE_COVER[svc]} alt={copy.title} priority w={1100} className="aspect-[4/5] rounded-3xl md:aspect-[5/6]" sizes="(min-width:768px) 45vw, 100vw" />
        </Container>
      </section>

      {pkgs.length ? (
        <section className="pt-16">
          <Container>
            <SectionHead eyebrow="Paket" title="Pilih sesuai kebutuhan" sub="Harga di bawah adalah rentang di semua lokasi. Harga pasti muncul setelah kamu memilih lokasi." />
            <div className="grid gap-4 md:grid-cols-3">
              {pkgs.map((p) => { const prices = p.locations.filter((l) => l.active && ix.loc.get(l.locationId)?.active).map((l) => l.price); return (
                <article key={p.id} className="flex flex-col rounded-2xl bg-[var(--s-card)] p-6 ring-1 ring-[var(--s-line)]">
                  <h3 className="font-display text-2xl">{p.name}</h3>
                  <p className="mt-1 text-sm text-[var(--s-muted)]">{p.description}</p>
                  {db.settings.website.showPrices && prices.length ? <p className="mt-4 font-display text-2xl">{rp(Math.min(...prices))}{Math.max(...prices) > Math.min(...prices) ? <span className="text-base text-[var(--s-muted)]"> – {rpShort(Math.max(...prices))}</span> : null}</p> : null}
                  <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                    <div className="flex items-center gap-2"><Clock className="size-4 text-[var(--s-muted)]" /><dd>{p.durationMin} menit</dd></div>
                    <div className="flex items-center gap-2"><Users className="size-4 text-[var(--s-muted)]" /><dd>{p.photographers} fotografer</dd></div>
                    <div className="flex items-center gap-2"><Images className="size-4 text-[var(--s-muted)]" /><dd>{p.photos} file</dd></div>
                    <div className="flex items-center gap-2"><Sparkles className="size-4 text-[var(--s-muted)]" /><dd>{p.edited} edit · {p.etaDays} hari</dd></div>
                  </dl>
                  {p.facilities.length ? <ul className="mt-4 space-y-1.5 border-t border-[var(--s-line)] pt-4 text-sm">{p.facilities.map((f) => <li key={f} className="flex gap-2"><span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--s-accent)]" />{f}</li>)}</ul> : null}
                  <SButton href={`/site/booking?svc=${svc}&pkg=${p.id}`} variant="ghost" className="mt-6 w-full">Pilih paket ini</SButton>
                </article>
              ); })}
            </div>
          </Container>
        </section>
      ) : null}

      {photos.length ? (
        <section className="pt-20">
          <Container>
            <SectionHead eyebrow="Contoh hasil" title={`Gaya foto ${copy.title.toLowerCase()} kami`} />
            <Gallery photos={photos} />
          </Container>
        </section>
      ) : null}

      <section className="pt-20">
        <Container>
          <SectionHead eyebrow="Tersedia di" title={`${cities.length} kota`} />
          <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {cities.map(({ r, from }) => (
              <li key={r.id} className="border-b border-[var(--s-line)]"><Link href={`/site/booking?svc=${svc}&city=${r.id}`} className="group flex items-center gap-3 py-3.5">
                <span className="flex-1">{r.city} <span className="text-xs text-[var(--s-muted)]">{TZ_LABEL[r.tz]}</span></span><span className="text-sm text-[var(--s-muted)]">mulai {rpShort(from!)}</span><ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link></li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="pt-20">
        <Container>
          <div className="rounded-3xl bg-[var(--s-ink)] p-8 text-[#f3ece0] md:p-12">
            <Eyebrow className="text-[#d7c3a1]">Siap booking?</Eyebrow>
            <H2 className="mt-3 max-w-xl text-white">Pilih kota dan jam — harga final langsung terlihat.</H2>
            <SButton href={`/site/booking?svc=${svc}`} variant="light" size="lg" className="mt-6">Mulai booking {copy.title.toLowerCase()}</SButton>
          </div>
        </Container>
      </section>
    </>
  );
}

