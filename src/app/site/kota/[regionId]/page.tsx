"use client";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, MapPin } from "lucide-react";
import { Container, NotFound, Photo, SButton, SectionHead, rpShort } from "@/components/site/kit";
import { useDB, useNow } from "@/data/store";
import { startingPrice } from "@/domain/booking-engine";
import { SERVICE_COPY, SERVICE_COVER, byTag } from "@/lib/photos";
import type { ServiceType } from "@/domain/types";
import { TZ_LABEL } from "@/domain/types";

const fmtD = (d: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", timeZone: "UTC" }).format(Date.parse(d + "T05:00:00Z"));

export default function Kota() {
  const { db, ix } = useDB();
  const t = useNow();
  const id = String(useParams().regionId ?? "");
  const r = ix.region.get(id);
  if (!r || !r.active) return <NotFound />;
  const locs = db.locations.filter((l) => l.active && l.type !== "Lokasi pelanggan" && l.regionId === r.id && db.packages.some((p) => p.active && p.locations.some((x) => x.locationId === l.id && x.active)));
  const services = (Object.keys(SERVICE_COPY) as ServiceType[]).map((s) => ({ s, from: startingPrice(db, ix, s, r.id) })).filter((x) => x.from !== null);
  const events = db.events.filter((e) => ix.loc.get(e.locationId)!.regionId === r.id && (e.status === "Dibuka" || e.status === "Berlangsung") && e.end >= new Date(t).toISOString().slice(0, 10));
  const fl = db.freelancers.filter((f) => f.active && f.regionId === r.id).length;
  const cover = r.province === "Bali" ? byTag("Bali")[0]!.id : SERVICE_COVER[services[0]?.s ?? "Wisuda"];
  return (
    <>
      <section className="relative overflow-hidden text-white">
        <Photo id={cover} alt={r.city} priority w={1800} className="kenburns absolute inset-0" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/20" />
        <Container className="relative pb-12 pt-28 md:pb-16 md:pt-40">
          <nav aria-label="Breadcrumb" className="text-sm text-white/75"><Link href="/site" className="hover:text-white">Beranda</Link> / <Link href="/site#kota" className="hover:text-white">Kota</Link></nav>
          <h1 className="mt-3 font-display text-[clamp(2.75rem,7vw,5.5rem)] font-medium leading-[0.95]">Fotografer di {r.city}</h1>
          <p className="mt-4 max-w-xl text-[17px] text-white/85">{fl} fotografer lokal · lokasi bebas kamu tentukan · jam sesi dalam {TZ_LABEL[r.tz]}</p>
          <SButton href={`/site/booking?city=${r.id}`} variant="light" size="lg" className="mt-6">Cek jadwal di {r.city}</SButton>
        </Container>
      </section>

      {events.length ? (
        <section className="pt-16"><Container>
          <SectionHead eyebrow="Wisuda & event" title={`Sedang dibuka di ${r.city}`} />
          <div className="grid gap-3 md:grid-cols-2">{events.map((e) => (
            <Link key={e.id} href={`/site/booking?event=${e.id}`} className="group flex items-center gap-4 rounded-2xl bg-[var(--s-card)] p-5 ring-1 ring-[var(--s-line)] hover:ring-[var(--s-ink)]">
              <div className="flex-1"><div className="font-display text-xl">{e.name}</div><div className="mt-1 text-sm text-[var(--s-muted)]">{ix.loc.get(e.locationId)!.name} · {fmtD(e.start)}{e.end !== e.start ? ` – ${fmtD(e.end)}` : ""}</div></div><ArrowRight className="size-5 transition-transform group-hover:translate-x-0.5" />
            </Link>))}</div>
        </Container></section>
      ) : null}

      <section className="pt-16"><Container>
        <SectionHead eyebrow="Layanan" title={`Yang bisa kamu booking di ${r.city}`} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{services.map(({ s, from }) => (
          <Link key={s} href={`/site/booking?city=${r.id}&svc=${s}`} className="group overflow-hidden rounded-2xl bg-[var(--s-card)] ring-1 ring-[var(--s-line)]">
            <Photo id={SERVICE_COVER[s]} alt={SERVICE_COPY[s].title} w={600} className="aspect-[4/3]" sizes="25vw" />
            <div className="flex items-center justify-between p-4"><div><div className="font-medium">{SERVICE_COPY[s].title}</div><div className="text-sm text-[var(--s-muted)]">mulai {rpShort(from!)}</div></div><ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></div>
          </Link>))}</div>
      </Container></section>

      <section className="pt-16"><Container>
        <SectionHead eyebrow="Inspirasi lokasi" title="Spot favorit di kota ini" sub="Kamu bebas menentukan lokasi sendiri — rumah, kafe, taman, atau kampus. Ini beberapa spot yang sering dipilih pelanggan kami." />
        <ul className="grid gap-3 md:grid-cols-2">{locs.map((l) => (
          <li key={l.id} className="rounded-2xl bg-[var(--s-card)] p-5 ring-1 ring-[var(--s-line)]">
            <div className="flex items-start justify-between gap-3"><div><div className="font-medium">{l.name}</div><div className="mt-0.5 text-xs uppercase tracking-wide text-[var(--s-muted)]">{l.type} · {String(l.openHour).padStart(2, "0")}.00–{String(l.closeHour).padStart(2, "0")}.00 {TZ_LABEL[r.tz]}</div></div>
              <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.name + " " + l.address)}`} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 text-sm underline underline-offset-4"><MapPin className="size-3.5" />Peta</a></div>
            <p className="mt-2 text-sm text-[var(--s-muted)]">{l.address}</p>
            <div className="mt-3 flex items-center justify-between border-t border-[var(--s-line)] pt-3 text-sm"><span className="text-[var(--s-muted)]">Titik temu: {l.meetingPoint}</span><Link href={`/site/booking?city=${r.id}`} className="font-medium hover:underline">Booking di sini</Link></div>
          </li>))}</ul>
      </Container></section>
    </>
  );
}
