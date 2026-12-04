"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarDays, Camera, CreditCard, MapPin, Search, Send, Sparkles, Star } from "lucide-react";
import { Container, Eyebrow, H2, Photo, SButton, SectionHead, ArrowLink, rp, rpShort, field } from "@/components/site/kit";
import { useDB, useNow } from "@/data/store";
import { startingPrice, regionsWithService, ISLAND } from "@/domain/booking-engine";
import { PHOTOS, SERVICE_COPY, SERVICE_COVER } from "@/lib/photos";
import type { ServiceType } from "@/domain/types";
import { TZ_LABEL } from "@/domain/types";
import { cn } from "@/lib/utils";

const SERVICES: ServiceType[] = ["Wisuda", "Prewedding", "Wedding", "Family", "Couple", "Personal", "Event", "Corporate"];
const slug = (s: string) => s.toLowerCase();

export default function SiteHome() {
  const { db, ix } = useDB();
  const t = useNow();
  const w = db.settings.website;
  const regions = regionsWithService(db, ix);
  const delivered = db.bookings.filter((b) => b.status === "delivered" && b.deliveredAt);
  const onTime = delivered.length ? delivered.filter((b) => Date.parse(b.deliveredAt!) <= Date.parse(b.editingDue!)).length / delivered.length : 0;
  const events = db.events.filter((e) => e.status !== "Selesai" && e.status !== "Draft" && e.end >= new Date(t).toISOString().slice(0, 10));
  const reviews = (db.reviews ?? []).filter((r) => r.status === "approved");
  return (
    <>
      <Hero regions={regions.length} sessions={db.bookings.filter((b) => !b.exception).length} />

      {/* Layanan */}
      <section id="layanan" className="scroll-mt-24 pt-24">
        <Container>
          <SectionHead eyebrow="Layanan" title={<>Satu tim, untuk setiap momen <em className="font-normal italic">penting</em></>} sub="Pilih jenis sesi. Harga dan jadwal menyesuaikan kota serta lokasi pemotretan yang kamu pilih." />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
            {SERVICES.map((s, i) => { const from = startingPrice(db, ix, s); return (
              <Link key={s} href={`/site/layanan/${slug(s)}`} className={cn("group relative overflow-hidden rounded-2xl", i === 0 ? "col-span-2 row-span-2 aspect-[4/5] md:aspect-auto" : "aspect-[4/5]")}>
                <Photo id={SERVICE_COVER[s]} alt={SERVICE_COPY[s].title} w={i === 0 ? 1200 : 700} className="absolute inset-0 transition-transform duration-700 group-hover:scale-[1.04]" sizes={i === 0 ? "(min-width:768px) 50vw, 100vw" : "(min-width:768px) 25vw, 50vw"} />
                <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                <span className="absolute inset-x-0 bottom-0 p-4 text-white md:p-5">
                  <span className={cn("block font-display leading-tight", i === 0 ? "text-3xl md:text-4xl" : "text-xl")}>{SERVICE_COPY[s].title}</span>
                  {i === 0 ? <span className="mt-1 block max-w-sm text-sm text-white/85">{SERVICE_COPY[s].line}</span> : null}
                  {from ? <span className="mt-1 block text-xs text-white/80">Mulai {rpShort(from)}</span> : null}
                </span>
              </Link>
            ); })}
            <a href={`https://wa.me/62${db.settings.business.phone.replace(/\D/g, "").replace(/^0/, "")}?text=${encodeURIComponent("Halo, saya ingin konsultasi sesi foto custom.")}`} target="_blank" rel="noopener noreferrer"
              className="flex aspect-[4/5] flex-col justify-between rounded-2xl bg-[var(--s-ink)] p-5 text-[#f3ece0] hover:bg-black">
              <span className="font-display text-xl leading-tight">Butuh sesi yang berbeda?</span>
              <span className="text-sm text-[#bfb3a2]">Lamaran, maternity, ulang tahun, atau konsep khusus — konsultasi gratis lewat WhatsApp.<span className="mt-3 flex items-center gap-1 font-medium text-white">Chat kami <ArrowRight className="size-4" /></span></span>
            </a>
          </div>
        </Container>
      </section>

      {/* Event wisuda */}
      {events.length ? (
        <section className="pt-24">
          <Container>
            <SectionHead eyebrow="Jadwal wisuda" title="Wisuda kampusmu sudah dibuka" sub="Slot di hari wisuda cepat habis. Pilih jam sesimu sekarang — DP mengunci jadwal." />
            <div className="-mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
              {events.slice(0, 6).map((e, i) => {
                const l = ix.loc.get(e.locationId)!; const r = ix.region.get(l.regionId)!;
                const days = Math.max(1, (Date.parse(e.end) - Date.parse(e.start)) / 86_400_000 + 1);
                const taken = db.bookings.filter((b) => b.eventId === e.id && !b.exception).length;
                const left = Math.max(0, Math.round(e.capacityPerDay * days - taken));
                const fmt = (d: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(Date.parse(d + "T05:00:00Z"));
                return (
                  <Link key={e.id} href={`/site/booking?event=${e.id}`} className="group w-[78vw] shrink-0 snap-start overflow-hidden rounded-2xl bg-[var(--s-card)] ring-1 ring-[var(--s-line)] transition-shadow hover:shadow-[0_12px_32px_rgba(60,40,10,.10)] md:w-auto">
                    <Photo id={PHOTOS.filter((p) => p.tags.includes("Wisuda"))[(i * 3 + 1) % 10]!.id} alt={e.name} w={700} className="aspect-[16/10]" sizes="(min-width:768px) 33vw, 80vw" />
                    <div className="p-5">
                      <div className="flex items-center gap-2 text-xs font-medium"><span className={cn("rounded-full px-2 py-0.5", e.status === "Berlangsung" ? "bg-[#f6e3c6] text-[#7a4c0c]" : "bg-[#e3efe8] text-[#1f5f3b]")}>{e.status === "Berlangsung" ? "Sedang berlangsung" : "Dibuka"}</span><span className="text-[var(--s-muted)]">{fmt(e.start)}{e.end !== e.start ? ` – ${fmt(e.end)}` : ""}</span></div>
                      <h3 className="mt-2 font-display text-xl leading-snug">{e.name}</h3>
                      <p className="mt-1 flex items-center gap-1 text-sm text-[var(--s-muted)]"><MapPin className="size-3.5" />{l.name}, {r.city}</p>
                      <div className="mt-4 flex items-center justify-between text-sm"><span className={left < 30 ? "font-medium text-[#a8431c]" : "text-[var(--s-muted)]"}>{left > 0 ? `Sisa ±${left} slot` : "Penuh"}</span><span className="inline-flex items-center gap-1 font-medium">Pilih jam <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></span></div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </Container>
        </section>
      ) : null}

      {/* Kota */}
      <section id="kota" className="scroll-mt-24 pt-24">
        <Container>
          <SectionHead eyebrow="Kota layanan" title={`Fotografer lokal di ${regions.length} kota`} sub="Fotografer kami tinggal di kota yang sama dengan lokasi pemotretanmu — tepat waktu, paham spot terbaik. Jam sesi selalu ditampilkan dalam zona waktu setempat." />
          <div className="grid gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
            {Object.entries(regions.reduce<Record<string, typeof regions>>((m, r) => { const k = ISLAND[r.province] ?? "Lainnya"; (m[k] ??= []).push(r); return m; }, {})).map(([island, list]) => (
              <div key={island}>
                <div className="mb-2 border-b border-[var(--s-line)] pb-2 font-display text-lg">{island}</div>
                <ul>{list.map((r) => { const from = Math.min(...(["Wisuda", "Prewedding", "Family"] as ServiceType[]).map((s) => startingPrice(db, ix, s, r.id) ?? Infinity)); return (
                  <li key={r.id}><Link href={`/site/kota/${r.id}`} className="group flex items-center gap-3 py-2.5 text-[15px]">
                    <span className="flex-1">{r.city}<span className="ml-2 text-xs text-[var(--s-muted)]">{r.province} · {TZ_LABEL[r.tz]}</span></span>
                    {Number.isFinite(from) ? <span className="text-sm text-[var(--s-muted)]">mulai {rpShort(from)}</span> : null}
                    <ArrowRight className="size-4 text-[var(--s-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--s-ink)]" />
                  </Link></li>
                ); })}</ul>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Portfolio */}
      <section className="pt-24">
        <Container>
          <SectionHead eyebrow="Portfolio" title="Cerita yang kami abadikan" action={<ArrowLink href="/site/portfolio">Lihat semua karya</ArrowLink>} />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:grid-rows-2 md:gap-4">
            {[PHOTOS[13], PHOTOS[0], PHOTOS[26], PHOTOS[19], PHOTOS[31]].map((p, i) => (
              <figure key={p!.id} className={cn("group relative overflow-hidden rounded-2xl", i === 0 ? "col-span-2 row-span-2 aspect-square md:aspect-auto" : "aspect-[4/5]")}>
                <Photo id={p!.id} alt={p!.alt} w={i === 0 ? 1100 : 600} className="absolute inset-0 transition-transform duration-700 group-hover:scale-[1.03]" sizes="(min-width:768px) 25vw, 50vw" />
                <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-3 text-xs text-white/90 opacity-0 transition-opacity group-hover:opacity-100">{p!.alt} · Foto: {p!.by}</figcaption>
              </figure>
            ))}
          </div>
        </Container>
      </section>

      <Packages />

      {/* Cara kerja */}
      <section className="pt-24">
        <Container>
          <SectionHead eyebrow="Cara kerja" title="Dari booking sampai foto di tanganmu" />
          <ol className="grid gap-4 md:grid-cols-5">
            {[
              [MapPin, "Pilih lokasi & jadwal", "Kota, kampus atau lokasi, lalu jam yang masih tersedia."],
              [CreditCard, `Bayar DP ${db.settings.booking.dpPercent}%`, `QRIS, Virtual Account, atau transfer. Slot dikunci ${db.settings.booking.reservationMinutes / 60} jam selama pembayaran.`],
              [Camera, "Sesi foto", "Fotografer lokal datang ke titik temu. Pelunasan H-" + db.settings.booking.finalDueDays + "."],
              [Sparkles, "Pantau progres", "Link tracking pribadi dikirim lewat WhatsApp: jadwal, editing, pembayaran."],
              [Send, "Terima foto", "Hasil edit dikirim lewat Google Drive pribadi sesuai estimasi paket."],
            ].map(([I, title, text], i) => { const Icon = I as typeof MapPin; return (
              <li key={i} className="rounded-2xl bg-[var(--s-card)] p-5 ring-1 ring-[var(--s-line)]">
                <div className="flex items-center justify-between"><Icon className="size-5 text-[var(--s-accent)]" /><span className="font-display text-sm text-[var(--s-muted)]">0{i + 1}</span></div>
                <div className="mt-6 font-medium">{title as string}</div><p className="mt-1 text-sm leading-relaxed text-[var(--s-muted)]">{text as string}</p>
              </li>
            ); })}
          </ol>
        </Container>
      </section>

      {/* Angka & ulasan */}
      <section className="pt-24">
        <Container>
          <div className="grid gap-8 rounded-3xl bg-[var(--s-ink)] p-8 text-[#f3ece0] md:grid-cols-[1fr_1.4fr] md:p-12">
            <div>
              <Eyebrow className="text-[#d7c3a1]">Bukti, bukan janji</Eyebrow>
              <H2 className="mt-3 text-white">Dipercaya untuk momen yang hanya terjadi sekali</H2>
              <p className="mt-3 text-sm leading-relaxed text-[#bfb3a2]">Angka di samping dihitung langsung dari sistem operasional kami, bukan perkiraan.</p>
            </div>
            <dl className="grid grid-cols-2 gap-6 self-center">
              {[[delivered.length.toLocaleString("id-ID"), "sesi selesai & foto terkirim"], [`${Math.round(onTime * 100)}%`, "foto dikirim tepat waktu"], [String(regions.length), "kota di 3 zona waktu"], [String(db.freelancers.filter((f) => f.active).length), "fotografer lokal terkurasi"]].map(([v, l]) => (
                <div key={l} className="border-t border-white/15 pt-4"><dt className="sr-only">{l}</dt><dd className="font-display text-4xl text-white">{v}</dd><dd className="mt-1 text-sm text-[#bfb3a2]">{l}</dd></div>
              ))}
            </dl>
          </div>
          {reviews.length ? (
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {reviews.slice(0, 6).map((r) => { const b = ix.booking.get(r.bookingId); const c = ix.customer.get(r.customerId); return (
                <figure key={r.id} className="rounded-2xl bg-[var(--s-card)] p-6 ring-1 ring-[var(--s-line)]">
                  <div className="flex gap-0.5 text-[#c78a1c]" aria-label={`${r.rating} dari 5 bintang`}>{Array.from({ length: 5 }, (_, i) => <Star key={i} className={cn("size-4", i < r.rating ? "fill-current" : "opacity-25")} />)}</div>
                  <blockquote className="mt-3 font-display text-lg leading-snug">“{r.text}”</blockquote>
                  <figcaption className="mt-4 text-sm text-[var(--s-muted)]">{c?.name.split(" ")[0]} · {b ? `${ix.pkg.get(b.packageId)!.service}, ${ix.region.get(ix.loc.get(b.locationId)!.regionId)!.city}` : ""}</figcaption>
                  {r.reply ? <p className="mt-3 border-l-2 border-[var(--s-accent)] pl-3 text-sm text-[var(--s-muted)]">Balasan kami: {r.reply}</p> : null}
                </figure>
              ); })}
            </div>
          ) : null}
        </Container>
      </section>

      <Faq />

      {/* CTA */}
      <section className="pt-24">
        <Container>
          <div className="relative overflow-hidden rounded-3xl">
            <Photo id="1537996194471-e657df975ab4" alt="Pura di tepi danau, Bali" className="absolute inset-0" w={1600} />
            <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-black/10" />
            <div className="relative max-w-xl p-8 text-white md:p-14">
              <H2 className="text-white">{w.cta}</H2>
              <p className="mt-3 text-white/85">{w.policy}</p>
              <div className="mt-6 flex flex-wrap gap-3"><SButton href="/site/booking" variant="light" size="lg">Mulai booking</SButton><SButton href="/site/cek" size="lg" className="bg-white/10 ring-1 ring-white/40 hover:bg-white/20">Cek pesanan</SButton></div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

function Hero({ regions, sessions }: { regions: number; sessions: number }) {
  const { db, ix } = useDB();
  const router = useRouter();
  const w = db.settings.website;
  const [city, setCity] = React.useState("");
  const [svc, setSvc] = React.useState("");
  const [date, setDate] = React.useState("");
  const heroes = ["1709777863741-e6bd986dda74", "1650768985749-52b5fa18a7d3", "1667354436356-a6264939ff27"];
  const [k, setK] = React.useState(0);
  React.useEffect(() => { const id = setInterval(() => setK((x) => (x + 1) % heroes.length), 6000); return () => clearInterval(id); }, [heroes.length]);
  const go = (e: React.FormEvent) => { e.preventDefault(); const p = new URLSearchParams(); if (city) p.set("city", city); if (svc) p.set("svc", svc); if (date) p.set("date", date); router.push(`/site/booking${p.size ? "?" + p : ""}`); };
  return (
    <section className="relative min-h-[100svh] overflow-hidden text-white">
      {heroes.map((id, i) => <Photo key={id} id={id} alt="" priority={i === 0} w={1800} className={cn("absolute inset-0 transition-opacity duration-[1500ms]", i === k ? "opacity-100" : "opacity-0")} />)}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.45)_0%,rgba(0,0,0,.15)_35%,rgba(0,0,0,.65)_100%)]" />
      <Container className="relative flex min-h-[100svh] flex-col justify-end pb-10 pt-32 md:pb-16">
        <p className="reveal mb-4 text-sm font-medium tracking-wide text-white/85">Jasa foto profesional · {regions} kota di Indonesia</p>
        <h1 className="reveal max-w-4xl font-display text-[clamp(2.5rem,6.4vw,5.5rem)] font-medium leading-[0.98] [animation-delay:80ms]">{w.headline}</h1>
        <p className="reveal mt-5 max-w-xl text-[17px] leading-relaxed text-white/85 [animation-delay:160ms]">{w.subheadline}</p>
        <form onSubmit={go} className="reveal mt-8 grid gap-2 rounded-2xl bg-[var(--s-card)] p-2 text-[var(--s-ink)] shadow-[0_20px_60px_rgba(0,0,0,.25)] [animation-delay:240ms] md:grid-cols-[1.2fr_1fr_1fr_auto]" aria-label="Cari jadwal">
          <label className="flex items-center gap-2 rounded-xl px-3 md:border-r md:border-[var(--s-line)]"><MapPin className="size-4 shrink-0 text-[var(--s-muted)]" /><span className="sr-only">Kota</span>
            <select value={city} onChange={(e) => setCity(e.target.value)} className="h-12 w-full bg-transparent text-[15px] outline-none"><option value="">Kota atau kampus</option>{regionsWithService(db, ix).map((r) => <option key={r.id} value={r.id}>{r.city}</option>)}</select></label>
          <label className="flex items-center gap-2 rounded-xl px-3 md:border-r md:border-[var(--s-line)]"><Camera className="size-4 shrink-0 text-[var(--s-muted)]" /><span className="sr-only">Layanan</span>
            <select value={svc} onChange={(e) => setSvc(e.target.value)} className="h-12 w-full bg-transparent text-[15px] outline-none"><option value="">Jenis sesi</option>{SERVICES.map((s) => <option key={s} value={s}>{SERVICE_COPY[s].title}</option>)}</select></label>
          <label className="flex items-center gap-2 rounded-xl px-3"><CalendarDays className="size-4 shrink-0 text-[var(--s-muted)]" /><span className="sr-only">Tanggal</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-12 w-full bg-transparent text-[15px] outline-none" /></label>
          <button type="submit" className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[var(--s-ink)] px-6 font-medium text-white hover:bg-black"><Search className="size-4" />Cek jadwal</button>
        </form>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-1 text-sm text-white/80"><span>{sessions.toLocaleString("id-ID")}+ sesi ditangani</span><span>DP {db.settings.booking.dpPercent}% · bayar QRIS / VA / transfer</span><span>Hasil via Google Drive pribadi</span></div>
      </Container>
    </section>
  );
}

function Packages() {
  const { db, ix } = useDB();
  const [svc, setSvc] = React.useState<ServiceType>("Wisuda");
  const services = SERVICES.filter((s) => db.packages.some((p) => p.active && p.service === s && !p.eventId));
  const pkgs = db.packages.filter((p) => p.active && p.service === svc && !p.eventId);
  const popular = pkgs.map((p) => [p.id, db.bookings.filter((b) => b.packageId === p.id).length] as const).sort((a, b) => b[1] - a[1])[0]?.[0];
  const show = db.settings.website.showPrices;
  return (
    <section id="paket" className="scroll-mt-24 pt-24">
      <Container>
        <SectionHead eyebrow="Paket & harga" title="Harga jelas sejak awal" sub="Harga final mengikuti lokasi pemotretan dan terlihat sebelum kamu membayar. Tidak ada biaya tersembunyi." />
        <div role="tablist" aria-label="Jenis sesi" className="-mx-5 mb-6 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:px-0">
          {services.map((s) => <button key={s} role="tab" aria-selected={s === svc} type="button" onClick={() => setSvc(s)} className={cn("h-10 shrink-0 rounded-full px-4 text-sm font-medium transition-colors", s === svc ? "bg-[var(--s-ink)] text-white" : "bg-[var(--s-card)] ring-1 ring-[var(--s-line)] hover:ring-[var(--s-ink)]")}>{SERVICE_COPY[s].title}</button>)}
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {pkgs.map((p) => { const prices = p.locations.filter((l) => l.active && ix.loc.get(l.locationId)?.active).map((l) => l.price); const min = Math.min(...prices), max = Math.max(...prices); const pop = p.id === popular && pkgs.length > 1; return (
            <article key={p.id} className={cn("relative flex flex-col rounded-2xl p-6", pop ? "bg-[var(--s-ink)] text-[#f3ece0]" : "bg-[var(--s-card)] ring-1 ring-[var(--s-line)]")}>
              {pop ? <span className="mb-3 self-start rounded-full bg-[var(--s-accent)] px-2.5 py-1 text-xs font-medium text-white">Paling dipilih</span> : null}
              <h3 className="font-display text-2xl">{p.name}</h3>
              <p className={cn("mt-1 text-sm", pop ? "text-[#bfb3a2]" : "text-[var(--s-muted)]")}>{p.durationMin} menit · {p.photographers} fotografer</p>
              {show && prices.length ? <p className="mt-5"><span className={cn("text-sm", pop ? "text-[#bfb3a2]" : "text-[var(--s-muted)]")}>Mulai</span> <span className="font-display text-3xl">{rp(min)}</span>{max > min ? <span className={cn("block text-xs", pop ? "text-[#bfb3a2]" : "text-[var(--s-muted)]")}>hingga {rp(max)} tergantung lokasi</span> : null}</p> : null}
              <ul className={cn("mt-5 space-y-2 text-sm", pop ? "text-[#e7ddcd]" : "")}>
                {[`${p.photos} file foto resolusi penuh`, `${p.edited} foto diedit profesional`, `Selesai dalam ${p.etaDays} hari`, ...p.facilities.slice(0, 2)].map((f) => <li key={f} className="flex gap-2"><span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--s-accent)]" />{f}</li>)}
              </ul>
              <SButton href={`/site/booking?svc=${svc}&pkg=${p.id}`} variant={pop ? "light" : "solid"} className="mt-6 w-full">Pilih paket ini</SButton>
            </article>
          ); })}
        </div>
        <p className="mt-4 text-sm text-[var(--s-muted)]">Tambahan tersedia saat booking: {db.addOns.filter((a) => a.active).map((a) => a.name.toLowerCase()).slice(0, 4).join(", ")}.</p>
      </Container>
    </section>
  );
}

function Faq() {
  const { db } = useDB();
  const s = db.settings;
  const items: [string, string][] = [
    ["Bagaimana cara mengunci jadwal?", `Pilih lokasi, paket, dan jam yang tersedia, lalu bayar DP ${s.booking.dpPercent}% (atau lunas). Slot dikunci selama ${s.booking.reservationMinutes / 60} jam untuk pembayaran; setelah pembayaran terkonfirmasi, booking langsung aktif dan kamu menerima link tracking lewat WhatsApp.`],
    ["Kapan pelunasan?", `Paling lambat H-${s.booking.finalDueDays} sebelum sesi. Pelunasan bisa dilakukan dari halaman tracking dengan QRIS/VA, atau unggah bukti transfer.`],
    ["Bagaimana foto dikirim?", "Lewat folder Google Drive pribadi yang hanya bisa diakses olehmu. Kamu juga bisa memantau progres editing di halaman tracking. Hasil akhir dibuka setelah pelunasan."],
    ["Bisa ganti jadwal?", s.booking.reschedule],
    ["Bagaimana jika dibatalkan?", s.booking.cancellation + " " + s.payment.refundPolicy],
    ["Kalau hujan saat sesi outdoor?", "Fotografer akan menghubungimu sebelum sesi. Bila cuaca tidak memungkinkan, sesi bisa digeser ke jam lain di hari yang sama atau dijadwalkan ulang tanpa biaya, sesuai ketersediaan."],
    ["Apakah fotografernya lokal?", "Ya. Setiap sesi ditangani fotografer yang tinggal di kota tersebut, dan sistem kami memastikan jadwalnya tidak bertabrakan dengan sesi lain."],
  ];
  return (
    <section id="faq" className="scroll-mt-24 pt-24">
      <Container className="grid gap-10 md:grid-cols-[1fr_1.6fr]">
        <div>
          <Eyebrow>Sebelum booking</Eyebrow>
          <H2 className="mt-3">Yang perlu kamu tahu</H2>
          <p className="mt-3 text-[15px] leading-relaxed text-[var(--s-muted)]">Masih ada pertanyaan? Tim kami membalas WhatsApp setiap hari pukul 08.00–21.00 WIB.</p>
        </div>
        <div className="divide-y divide-[var(--s-line)] border-y border-[var(--s-line)]">
          {items.map(([q, a]) => (
            <details key={q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-medium marker:hidden">{q}<span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full ring-1 ring-[var(--s-line)] transition-transform group-open:rotate-45">+</span></summary>
              <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-[var(--s-muted)]">{a}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
