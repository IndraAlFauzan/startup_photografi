"use client";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, ChevronRight, Clock, Images, Lock, MapPin, ShieldCheck, Tag, Users } from "lucide-react";
import { Container, Photo, SButton, field, rp } from "@/components/site/kit";
import { useDB, useNow } from "@/data/store";
import { createReservation } from "@/data/actions";
import { offersAt, slotsFor, quote, regionsWithService, ymdLocal, ISLAND } from "@/domain/booking-engine";
import { fmtLocal } from "@/domain/rules";
import { SERVICE_COPY, SERVICE_COVER } from "@/lib/photos";
import type { ServiceType, TxMethod } from "@/domain/types";
import { TZ_LABEL } from "@/domain/types";
import { cn } from "@/lib/utils";

const STEPS = ["Lokasi", "Paket", "Jadwal", "Tambahan", "Data diri", "Pembayaran"] as const;

export default function BookingPage() {
  return <React.Suspense fallback={<Container className="py-24 text-[var(--s-muted)]">Memuat…</Container>}><Wizard /></React.Suspense>;
}

function Wizard() {
  const { db, ix } = useDB();
  const t = useNow();
  const sp = useSearchParams();
  const router = useRouter();
  const top = React.useRef<HTMLDivElement>(null);

  // --- inisialisasi dari URL (hero search, kartu event, halaman kota/layanan) ---
  const init = React.useMemo(() => {
    const ev = sp.get("event") ? ix.event.get(sp.get("event")!) : undefined;
    const loc = ev ? ix.loc.get(ev.locationId) : sp.get("loc") ? ix.loc.get(sp.get("loc")!) : undefined;
    const svc = (Object.keys(SERVICE_COPY) as ServiceType[]).find((s) => s === sp.get("svc"));
    const pkg = sp.get("pkg") ? ix.pkg.get(sp.get("pkg")!) : undefined;
    return { eventId: ev?.id, locationId: loc?.id, city: loc?.regionId ?? (sp.get("city") && ix.region.get(sp.get("city")!) ? sp.get("city")! : ""), svc: svc ?? pkg?.service, pkgId: pkg?.id, date: sp.get("date") ?? "" };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [step, setStep] = React.useState(init.locationId ? 1 : 0);
  const [city, setCity] = React.useState(init.city);
  const [svc, setSvc] = React.useState<ServiceType | undefined>(init.svc);
  const [eventId, setEventId] = React.useState<string | undefined>(init.eventId);
  const [locationId, setLocationId] = React.useState<string | undefined>(init.locationId);
  const [pkgId, setPkgId] = React.useState<string | undefined>(undefined);
  const [ymd, setYmd] = React.useState<string>(init.date);
  const [start, setStart] = React.useState<number | undefined>();
  const [addOnIds, setAddOnIds] = React.useState<string[]>([]);
  const [name, setName] = React.useState(""); const [phone, setPhone] = React.useState(""); const [email, setEmail] = React.useState(""); const [note, setNote] = React.useState("");
  const [promoInput, setPromoInput] = React.useState(""); const [promo, setPromo] = React.useState("");
  const [payFull, setPayFull] = React.useState(false);
  const methods = db.settings.payment.methods.filter((m) => m !== "Manual");
  const [method, setMethod] = React.useState<TxMethod>(methods[0] ?? "QRIS");
  const [agree, setAgree] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const loc = locationId ? ix.loc.get(locationId) : undefined;
  const region = loc ? ix.region.get(loc.regionId)! : city ? ix.region.get(city) : undefined;
  const tz = region?.tz ?? "Asia/Jakarta";
  const ev = eventId ? ix.event.get(eventId) : undefined;
  const offers = loc ? offersAt(db, ix, loc.id, eventId) : [];
  const offer = offers.find((o) => o.pkg.id === pkgId);
  // paket dari URL dipilih otomatis bila dijual di lokasi tsb
  React.useEffect(() => { if (loc && !pkgId && init.pkgId && offers.some((o) => o.pkg.id === init.pkgId)) setPkgId(init.pkgId); }, [locationId]); // eslint-disable-line react-hooks/exhaustive-deps
  const addOns = offer ? db.addOns.filter((a) => a.active && a.packageIds.includes(offer.pkg.id) && (!a.locationIds.length || a.locationIds.includes(loc!.id))) : [];
  const q = offer && loc ? quote(db, ix, { locationId: loc.id, packageId: offer.pkg.id, addOnIds, promoCode: promo || undefined, payFull, eventId, ymd: ymd || undefined }) : null;
  const today = ymdLocal(t, tz);
  const dates = React.useMemo(() => {
    if (ev) { const out: string[] = []; for (let d = Date.parse(ev.start + "T00:00:00Z"); d <= Date.parse(ev.end + "T00:00:00Z"); d += 86_400_000) { const s = new Date(d).toISOString().slice(0, 10); if (s >= today) out.push(s); } return out; }
    return Array.from({ length: 21 }, (_, i) => new Date(Date.parse(today + "T00:00:00Z") + i * 86_400_000).toISOString().slice(0, 10));
  }, [ev, today]);
  const slots = loc && offer && ymd ? slotsFor(db, ix, { locationId: loc.id, packageId: offer.pkg.id, ymd, eventId }, t) : [];
  const slot = slots.find((s) => s.start === start);

  const go = (n: number) => { setErr(null); setStep(n); requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" })); };
  const done = [!!loc, !!offer, !!slot?.ok, true, false, false];
  const phoneOk = /^0\d{9,13}$/.test(phone.replace(/\D/g, "").replace(/^62/, "0"));
  const emailOk = !email || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
  done[4] = !!name.trim() && phoneOk && emailOk;
  const canNext = [done[0], done[1], done[2], true, done[4], agree][step];

  const submit = () => {
    if (!loc || !offer || start === undefined) return;
    setBusy(true);
    const r = createReservation({ locationId: loc.id, packageId: offer.pkg.id, start, eventId, addOnIds, promoCode: promo || undefined, payFull, name, phone, email: email || undefined, note: note || undefined, method });
    setBusy(false);
    if (!r.ok) { setErr(r.message); if (/jadwal|tidak tersedia/i.test(r.message)) { setStart(undefined); go(2); setErr(r.message); } return; }
    router.push(`/site/bayar/${r.payToken}`);
  };

  const regions = regionsWithService(db, ix);
  return (
    <div className="pb-32 pt-8 md:pb-16 md:pt-12">
      <Container>
        <div ref={top} className="scroll-mt-28" />
        <h1 className="font-display text-[clamp(2rem,4vw,3rem)] font-medium leading-tight">Booking sesi foto</h1>
        <p className="mt-1 text-[15px] text-[var(--s-muted)]">Jadwal dikunci {db.settings.booking.reservationMinutes / 60} jam setelah kamu lanjut ke pembayaran.</p>
        <ol className="-mx-5 mt-6 flex gap-1 overflow-x-auto px-5 pb-1 md:mx-0 md:px-0" aria-label="Langkah booking">
          {STEPS.map((s, i) => { const reachable = i <= step || done.slice(0, i).every(Boolean); return (
            <li key={s} className="shrink-0"><button type="button" disabled={!reachable} onClick={() => go(i)} aria-current={i === step ? "step" : undefined}
              className={cn("flex h-9 items-center gap-2 rounded-full pl-1.5 pr-3.5 text-sm transition-colors", i === step ? "bg-[var(--s-ink)] text-white" : reachable ? "hover:bg-[var(--s-soft)]" : "text-[#b2a896]")}>
              <span className={cn("grid size-6 place-items-center rounded-full text-xs", i === step ? "bg-white/15" : i < step && done[i] ? "bg-[var(--s-accent)] text-white" : "ring-1 ring-current/30")}>{i < step && done[i] ? <Check className="size-3.5" /> : i + 1}</span>{s}
            </button></li>
          ); })}
        </ol>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="min-w-0">
            {err ? <div role="alert" className="mb-4 rounded-xl bg-[#fbe9e1] px-4 py-3 text-sm text-[#8a2f12]">{err}</div> : null}

            {step === 0 ? (
              <section aria-labelledby="h-lok">
                <h2 id="h-lok" className="font-display text-2xl">Di kota mana sesimu?</h2>
                <div className="mt-4 flex flex-wrap gap-2">
                  {Object.entries(regions.reduce<Record<string, typeof regions>>((m, r) => { (m[ISLAND[r.province] ?? "Lainnya"] ??= []).push(r); return m; }, {})).flatMap(([, list]) => list).map((r) => (
                    <button key={r.id} type="button" onClick={() => { setCity(r.id); if (loc?.regionId !== r.id) { setLocationId(undefined); setEventId(undefined); setPkgId(undefined); setStart(undefined); } }} aria-pressed={city === r.id}
                      className={cn("h-10 rounded-full px-4 text-sm transition-colors", city === r.id ? "bg-[var(--s-ink)] text-white" : "bg-[var(--s-card)] ring-1 ring-[var(--s-line)] hover:ring-[var(--s-ink)]")}>{r.city}</button>
                  ))}
                </div>
                {city ? <LocationPicker city={city} svc={svc} setSvc={setSvc} today={today} value={{ locationId, eventId }} onPick={(l, e) => { setLocationId(l); setEventId(e); setPkgId(undefined); setStart(undefined); setAddOnIds([]); if (e) { const ee = ix.event.get(e)!; setYmd(ee.start >= today ? ee.start : today); } go(1); }} /> : <p className="mt-6 text-sm text-[var(--s-muted)]">Pilih kota untuk melihat kampus, gedung, dan lokasi pemotretan.</p>}
              </section>
            ) : null}

            {step === 1 && loc ? (
              <section aria-labelledby="h-pkg">
                <h2 id="h-pkg" className="font-display text-2xl">Pilih paket</h2>
                <p className="mt-1 text-sm text-[var(--s-muted)]">Harga sudah termasuk lokasi {loc.name}.</p>
                {!ev ? <div className="mt-4 flex flex-wrap gap-2">{Array.from(new Set(offers.map((o) => o.pkg.service))).map((s) => (
                  <button key={s} type="button" aria-pressed={svc === s} onClick={() => setSvc(svc === s ? undefined : s)} className={cn("h-9 rounded-full px-3.5 text-sm", svc === s ? "bg-[var(--s-ink)] text-white" : "bg-[var(--s-card)] ring-1 ring-[var(--s-line)]")}>{SERVICE_COPY[s].title}</button>
                ))}</div> : null}
                <div className="mt-4 grid gap-3">
                  {offers.filter((o) => ev || !svc || o.pkg.service === svc).map((o) => (
                    <button key={o.pkg.id} type="button" onClick={() => { setPkgId(o.pkg.id); setSvc(o.pkg.service); setAddOnIds([]); setStart(undefined); go(2); }} aria-pressed={pkgId === o.pkg.id}
                      className={cn("grid gap-4 rounded-2xl bg-[var(--s-card)] p-4 text-left ring-1 transition-shadow sm:grid-cols-[120px_1fr_auto] sm:items-center", pkgId === o.pkg.id ? "ring-2 ring-[var(--s-ink)]" : "ring-[var(--s-line)] hover:shadow-[0_8px_24px_rgba(60,40,10,.08)]")}>
                      <Photo id={SERVICE_COVER[o.pkg.service]} alt="" w={300} className="hidden aspect-square rounded-xl sm:block" sizes="120px" />
                      <span className="min-w-0"><span className="block text-xs font-medium uppercase tracking-wide text-[var(--s-accent)]">{SERVICE_COPY[o.pkg.service].title}</span><span className="mt-0.5 block font-display text-xl">{o.pkg.name}</span>
                        <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--s-muted)]"><span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{o.durationMin} menit</span><span className="inline-flex items-center gap-1"><Users className="size-3.5" />{o.pkg.photographers} fotografer</span><span className="inline-flex items-center gap-1"><Images className="size-3.5" />{o.pkg.photos} file · {o.pkg.edited} edit</span><span>Selesai {o.pkg.etaDays} hari</span></span></span>
                      <span className="flex items-center justify-between gap-3 sm:flex-col sm:items-end"><span className="font-display text-2xl">{rp(o.price)}</span><span className="inline-flex items-center text-sm font-medium">Pilih <ChevronRight className="size-4" /></span></span>
                    </button>
                  ))}
                  {!offers.length ? <p className="text-sm text-[var(--s-muted)]">Belum ada paket aktif di lokasi ini.</p> : null}
                </div>
              </section>
            ) : null}

            {step === 2 && loc && offer ? (
              <section aria-labelledby="h-jdw">
                <h2 id="h-jdw" className="font-display text-2xl">Pilih tanggal & jam</h2>
                <p className="mt-1 text-sm text-[var(--s-muted)]">Waktu dalam {TZ_LABEL[tz]} ({region?.city}). Sesi {offer.durationMin} menit.</p>
                <div className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-2 md:mx-0 md:px-0" role="listbox" aria-label="Tanggal">
                  {dates.map((d) => { const dt = Date.parse(d + "T05:00:00Z"); return (
                    <button key={d} type="button" role="option" aria-selected={ymd === d} onClick={() => { setYmd(d); setStart(undefined); }}
                      className={cn("flex w-16 shrink-0 flex-col items-center rounded-2xl py-2.5 text-sm transition-colors", ymd === d ? "bg-[var(--s-ink)] text-white" : "bg-[var(--s-card)] ring-1 ring-[var(--s-line)] hover:ring-[var(--s-ink)]")}>
                      <span className="text-xs opacity-70">{new Intl.DateTimeFormat("id-ID", { weekday: "short", timeZone: "UTC" }).format(dt)}</span><span className="font-display text-xl">{d.slice(8)}</span><span className="text-xs opacity-70">{new Intl.DateTimeFormat("id-ID", { month: "short", timeZone: "UTC" }).format(dt)}</span>
                    </button>
                  ); })}
                </div>
                {!ev ? <label className="mt-2 inline-flex items-center gap-2 text-sm text-[var(--s-muted)]">Tanggal lain <input type="date" min={today} value={ymd} onChange={(e) => { setYmd(e.target.value); setStart(undefined); }} className="h-9 rounded-lg border border-[var(--s-line)] bg-[var(--s-card)] px-2 text-[var(--s-ink)]" /></label> : null}
                {ymd ? (
                  slots.length ? (
                    <>
                      <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                        {slots.map((s) => (
                          <button key={s.start} type="button" disabled={!s.ok} onClick={() => setStart(s.start)} aria-pressed={start === s.start} title={s.reason}
                            className={cn("flex h-14 flex-col items-center justify-center rounded-xl text-sm transition-colors", start === s.start ? "bg-[var(--s-ink)] text-white" : s.ok ? "bg-[var(--s-card)] ring-1 ring-[var(--s-line)] hover:ring-[var(--s-ink)]" : "cursor-not-allowed bg-transparent text-[#b2a896] line-through decoration-1 ring-1 ring-dashed ring-[var(--s-line)]")}>
                            <span className="font-medium tabular-nums">{s.label}</span>
                            {s.ok && s.left === 1 ? <span className={cn("text-[11px]", start === s.start ? "text-white/75" : "text-[#a8431c]")}>slot terakhir</span> : !s.ok ? <span className="text-[11px] no-underline">{s.reason === "Sudah lewat" ? "lewat" : "penuh"}</span> : null}
                          </button>
                        ))}
                      </div>
                      {!slots.some((s) => s.ok) ? <p className="mt-3 text-sm text-[#8a2f12]">Tidak ada jam tersedia di tanggal ini. Coba tanggal lain.</p> : null}
                      <p className="mt-3 text-xs text-[var(--s-muted)]">Jam dicoret sudah penuh, lewat batas pemesanan (minimal 3 jam sebelumnya), atau fotografer di kota ini sedang bertugas.</p>
                    </>
                  ) : <p className="mt-5 text-sm text-[var(--s-muted)]">Lokasi tidak melayani sesi di tanggal ini.</p>
                ) : <p className="mt-5 text-sm text-[var(--s-muted)]">Pilih tanggal untuk melihat jam yang tersedia.</p>}
              </section>
            ) : null}

            {step === 3 && offer ? (
              <section aria-labelledby="h-add">
                <h2 id="h-add" className="font-display text-2xl">Mau tambah sesuatu?</h2>
                <p className="mt-1 text-sm text-[var(--s-muted)]">Opsional. Bisa dilewati.</p>
                <div className="mt-4 grid gap-2">
                  {addOns.map((a) => { const on = addOnIds.includes(a.id); return (
                    <label key={a.id} className={cn("flex cursor-pointer items-center gap-3 rounded-xl bg-[var(--s-card)] p-4 ring-1", on ? "ring-2 ring-[var(--s-ink)]" : "ring-[var(--s-line)]")}>
                      <input type="checkbox" checked={on} onChange={() => setAddOnIds(on ? addOnIds.filter((x) => x !== a.id) : [...addOnIds, a.id])} className="size-5 accent-[var(--s-ink)]" />
                      <span className="flex-1">{a.name}</span><span className="font-medium">+{rp(a.price)}</span>
                    </label>
                  ); })}
                  {!addOns.length ? <p className="text-sm text-[var(--s-muted)]">Tidak ada tambahan untuk paket ini.</p> : null}
                </div>
              </section>
            ) : null}

            {step === 4 ? (
              <section aria-labelledby="h-data" className="max-w-xl">
                <h2 id="h-data" className="font-display text-2xl">Data pemesan</h2>
                <p className="mt-1 text-sm text-[var(--s-muted)]">Konfirmasi, link tracking, dan pengingat sesi dikirim ke WhatsApp ini.</p>
                <div className="mt-4 grid gap-4">
                  <label className="grid gap-1.5 text-sm font-medium">Nama lengkap<input className={field} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Nama sesuai yang akan difoto" /></label>
                  <label className="grid gap-1.5 text-sm font-medium">Nomor WhatsApp<input className={field} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="0812xxxxxxxx" aria-invalid={!!phone && !phoneOk} />{phone && !phoneOk ? <span className="text-xs font-normal text-[#8a2f12]">Format nomor belum benar, contoh 081234567890</span> : null}</label>
                  <label className="grid gap-1.5 text-sm font-medium">Email <span className="-mt-1 text-xs font-normal text-[var(--s-muted)]">Opsional, untuk salinan invoice</span><input className={field} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" aria-invalid={!emailOk} />{!emailOk ? <span className="text-xs font-normal text-[#8a2f12]">Format email belum benar</span> : null}</label>
                  <label className="grid gap-1.5 text-sm font-medium">Catatan untuk fotografer <span className="-mt-1 text-xs font-normal text-[var(--s-muted)]">Opsional — jumlah orang, konsep, fakultas, dll.</span><textarea className={cn(field, "h-24 py-3")} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></label>
                </div>
              </section>
            ) : null}

            {step === 5 && q && offer && loc && slot ? (
              <section aria-labelledby="h-pay" className="max-w-xl">
                <h2 id="h-pay" className="font-display text-2xl">Pembayaran</h2>
                <fieldset className="mt-4"><legend className="text-sm font-medium">Bayar sekarang</legend>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {[false, ...(db.settings.booking.allowFullPayment ? [true] : [])].map((full) => { const amt = full ? q.snapshot.total : q.snapshot.dp; return (
                      <label key={String(full)} className={cn("cursor-pointer rounded-xl bg-[var(--s-card)] p-4 ring-1", payFull === full ? "ring-2 ring-[var(--s-ink)]" : "ring-[var(--s-line)]")}>
                        <input type="radio" name="pf" className="sr-only" checked={payFull === full} onChange={() => setPayFull(full)} />
                        <span className="block text-sm text-[var(--s-muted)]">{full ? "Lunas sekarang" : `DP ${q.snapshot.dpPercent}%`}</span><span className="block font-display text-2xl">{rp(amt)}</span>
                        <span className="mt-1 block text-xs text-[var(--s-muted)]">{full ? "Tidak perlu pelunasan lagi" : `Sisa ${rp(q.snapshot.total - q.snapshot.dp)} ${slot.start - t < db.settings.booking.finalDueDays * 86_400_000 ? "sebelum sesi dimulai" : `paling lambat H-${db.settings.booking.finalDueDays}`}`}</span>
                      </label>
                    ); })}
                  </div>
                </fieldset>
                <fieldset className="mt-5"><legend className="text-sm font-medium">Metode</legend>
                  <div className="mt-2 flex flex-wrap gap-2">{methods.map((m) => (
                    <label key={m} className={cn("cursor-pointer rounded-full px-4 py-2 text-sm ring-1", method === m ? "bg-[var(--s-ink)] text-white ring-[var(--s-ink)]" : "bg-[var(--s-card)] ring-[var(--s-line)]")}><input type="radio" name="m" className="sr-only" checked={method === m} onChange={() => setMethod(m)} />{m}</label>
                  ))}</div>
                </fieldset>
                <div className="mt-5"><label className="text-sm font-medium" htmlFor="promo">Kode promo</label>
                  <div className="mt-2 flex gap-2"><input id="promo" className={cn(field, "uppercase")} value={promoInput} onChange={(e) => setPromoInput(e.target.value)} placeholder="Opsional" />
                    <SButton variant="ghost" onClick={() => setPromo(promoInput.trim().toUpperCase())} disabled={!promoInput.trim()} className="h-12 shrink-0">Pakai</SButton></div>
                  {promo ? (q.promo ? <p className="mt-1.5 flex items-center gap-1 text-sm text-[#1f5f3b]"><Tag className="size-3.5" />{q.promo.code}: hemat {rp(q.snapshot.discount)} <button type="button" className="ml-2 underline" onClick={() => { setPromo(""); setPromoInput(""); }}>Hapus</button></p> : <p className="mt-1.5 text-sm text-[#8a2f12]">{q.promoError}</p>) : null}
                </div>
                <label className="mt-6 flex gap-3 rounded-xl bg-[var(--s-soft)] p-4 text-sm leading-relaxed">
                  <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--s-ink)]" />
                  <span>Saya setuju dengan kebijakan: {db.settings.booking.cancellation} {db.settings.booking.reschedule}</span>
                </label>
                <SButton onClick={submit} disabled={!agree || busy || (!!promo && !q.promo)} size="lg" className="mt-5 hidden w-full lg:flex"><Lock className="size-4" />Kunci jadwal & bayar {rp(q.payNow)}</SButton>
                <p className="mt-3 flex items-center gap-1.5 text-xs text-[var(--s-muted)]"><ShieldCheck className="size-3.5" />Jadwal belum terkunci sampai kamu menekan tombol di atas.</p>
              </section>
            ) : null}

            <div className="mt-8 hidden items-center justify-between border-t border-[var(--s-line)] pt-5 lg:flex">
              {step > 0 ? <button type="button" onClick={() => go(step - 1)} className="inline-flex items-center gap-1.5 text-sm font-medium"><ArrowLeft className="size-4" />Kembali</button> : <span />}
              {step < 5 && step !== 0 && step !== 1 ? <SButton onClick={() => go(step + 1)} disabled={!canNext} size="lg">{step === 3 && !addOnIds.length ? "Lewati" : "Lanjut"}<ChevronRight className="size-4" /></SButton> : null}
            </div>
          </div>

          <Summary loc={loc} ev={ev} offer={offer} slot={slot} tz={tz} q={q} city={region?.city} />
        </div>
      </Container>

      {/* bar bawah mobile */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--s-line)] bg-[var(--s-card)]/95 px-5 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-3">
          {step > 0 ? <button type="button" onClick={() => go(step - 1)} className="grid size-12 shrink-0 place-items-center rounded-full ring-1 ring-[var(--s-line)]" aria-label="Kembali"><ArrowLeft className="size-5" /></button> : null}
          <div className="min-w-0 flex-1"><div className="truncate text-xs text-[var(--s-muted)]">{offer ? offer.pkg.name : "Belum memilih paket"}</div><div className="font-display text-xl">{q ? rp(step === 5 ? q.payNow : q.snapshot.total) : "—"}</div></div>
          {step === 5 ? <SButton onClick={submit} disabled={!agree || busy || (!!promo && !q?.promo)} size="lg"><Lock className="size-4" />Bayar</SButton>
            : step >= 2 ? <SButton onClick={() => go(step + 1)} disabled={!canNext} size="lg">{step === 3 && !addOnIds.length ? "Lewati" : "Lanjut"}</SButton> : null}
        </div>
      </div>
    </div>
  );
}

function LocationPicker({ city, svc, setSvc, today, value, onPick }: { city: string; svc?: ServiceType; setSvc: (s?: ServiceType) => void; today: string; value: { locationId?: string; eventId?: string }; onPick: (loc: string, ev?: string) => void }) {
  const { db, ix } = useDB();
  const events = db.events.filter((e) => (e.status === "Dibuka" || e.status === "Berlangsung") && e.end >= today && ix.loc.get(e.locationId)!.regionId === city && offersAt(db, ix, e.locationId, e.id).length);
  const locs = db.locations.filter((l) => l.active && l.regionId === city).map((l) => ({ l, offers: offersAt(db, ix, l.id) })).filter((x) => x.offers.length);
  const svcs = Array.from(new Set(locs.flatMap((x) => x.offers.map((o) => o.pkg.service))));
  const shown = locs.filter((x) => !svc || x.offers.some((o) => o.pkg.service === svc));
  const tz = ix.region.get(city)!.tz;
  return (
    <div className="mt-8">
      {events.length && (!svc || svc === "Wisuda" || svc === "Event") ? (
        <>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-[var(--s-muted)]">Wisuda & event dibuka</h3>
          <div className="mt-3 grid gap-3 md:grid-cols-2">{events.map((e) => (
            <button key={e.id} type="button" onClick={() => onPick(e.locationId, e.id)} aria-pressed={value.eventId === e.id} className={cn("rounded-2xl bg-[var(--s-card)] p-4 text-left ring-1", value.eventId === e.id ? "ring-2 ring-[var(--s-ink)]" : "ring-[var(--s-line)] hover:ring-[var(--s-ink)]")}>
              <span className="block font-display text-lg leading-snug">{e.name}</span>
              <span className="mt-1 flex items-center gap-1 text-sm text-[var(--s-muted)]"><MapPin className="size-3.5" />{ix.loc.get(e.locationId)!.name}</span>
              <span className="mt-2 block text-sm">{fmtLocal(e.start + "T05:00:00Z", tz, { day: "numeric", month: "long" })}{e.end !== e.start ? ` – ${fmtLocal(e.end + "T05:00:00Z", tz, { day: "numeric", month: "long" })}` : ""}</span>
            </button>))}</div>
        </>
      ) : null}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-[var(--s-muted)]">Lokasi pemotretan</h3>
        <div className="flex flex-wrap gap-1.5">{svcs.map((s) => <button key={s} type="button" aria-pressed={svc === s} onClick={() => setSvc(svc === s ? undefined : s)} className={cn("h-8 rounded-full px-3 text-xs", svc === s ? "bg-[var(--s-ink)] text-white" : "ring-1 ring-[var(--s-line)]")}>{SERVICE_COPY[s].title}</button>)}</div>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">{shown.map(({ l, offers }) => { const o = offers.filter((x) => !svc || x.pkg.service === svc); return (
        <button key={l.id} type="button" onClick={() => onPick(l.id)} aria-pressed={value.locationId === l.id && !value.eventId} className={cn("rounded-2xl bg-[var(--s-card)] p-4 text-left ring-1", value.locationId === l.id && !value.eventId ? "ring-2 ring-[var(--s-ink)]" : "ring-[var(--s-line)] hover:ring-[var(--s-ink)]")}>
          <span className="flex items-start justify-between gap-3"><span className="font-medium">{l.name}</span><span className="shrink-0 text-sm">mulai <span className="font-display text-lg">{rp(o[0]!.price)}</span></span></span>
          <span className="mt-0.5 block text-xs uppercase tracking-wide text-[var(--s-muted)]">{l.type}</span>
          <span className="mt-2 line-clamp-1 block text-sm text-[var(--s-muted)]">{l.address}</span>
          <span className="mt-2 block text-xs text-[var(--s-muted)]">{Array.from(new Set(o.map((x) => SERVICE_COPY[x.pkg.service].title))).join(" · ")}</span>
        </button>
      ); })}</div>
      {!shown.length ? <p className="mt-3 text-sm text-[var(--s-muted)]">Belum ada lokasi untuk layanan ini di kota tersebut.</p> : null}
    </div>
  );
}

function Summary({ loc, ev, offer, slot, tz, q, city }: { loc?: ReturnType<ReturnType<typeof useDB>["ix"]["loc"]["get"]>; ev?: { name: string }; offer?: ReturnType<typeof offersAt>[number]; slot?: { start: number; end: number }; tz: string; q: ReturnType<typeof quote> | null; city?: string }) {
  return (
    <aside className="hidden self-start lg:sticky lg:top-28 lg:block" aria-label="Ringkasan pesanan">
      <div className="overflow-hidden rounded-2xl bg-[var(--s-card)] ring-1 ring-[var(--s-line)]">
        {offer ? <Photo id={SERVICE_COVER[offer.pkg.service]} alt="" w={700} className="aspect-[16/9]" sizes="360px" /> : null}
        <div className="p-5">
          <div className="font-display text-xl">{offer ? offer.pkg.name : "Ringkasan"}</div>
          <dl className="mt-4 space-y-3 text-sm">
            <Row k="Kota" v={city} /><Row k="Lokasi" v={ev ? `${ev.name} — ${loc?.name}` : loc?.name} />
            <Row k="Jadwal" v={slot ? `${fmtLocal(slot.start, tz, { weekday: "long", day: "numeric", month: "long" })}, ${fmtLocal(slot.start, tz, { hour: "2-digit", minute: "2-digit" })}–${fmtLocal(slot.end, tz, { hour: "2-digit", minute: "2-digit" })} ${TZ_LABEL[tz as keyof typeof TZ_LABEL]}` : undefined} />
          </dl>
          {q ? (
            <dl className="mt-5 space-y-2 border-t border-[var(--s-line)] pt-4 text-sm">
              <div className="flex justify-between"><dt>Paket</dt><dd>{rp(q.snapshot.base)}</dd></div>
              {q.snapshot.addOns.map((a) => <div key={a.id} className="flex justify-between text-[var(--s-muted)]"><dt>{a.name}</dt><dd>+{rp(a.price)}</dd></div>)}
              {q.snapshot.discount ? <div className="flex justify-between text-[#1f5f3b]"><dt>Promo {q.snapshot.promoCode}</dt><dd>−{rp(q.snapshot.discount)}</dd></div> : null}
              <div className="flex justify-between border-t border-[var(--s-line)] pt-2 font-medium"><dt>Total</dt><dd className="font-display text-lg">{rp(q.snapshot.total)}</dd></div>
              <div className="flex justify-between text-[var(--s-muted)]"><dt>Dibayar sekarang</dt><dd>{rp(q.payNow)}</dd></div>
            </dl>
          ) : null}
        </div>
      </div>
      <p className="mt-3 px-1 text-xs leading-relaxed text-[var(--s-muted)]">Harga dikunci saat checkout dan tidak berubah walau harga katalog diperbarui.</p>
    </aside>
  );
}
function Row({ k, v }: { k: string; v?: string }) {
  return <div><dt className="text-xs text-[var(--s-muted)]">{k}</dt><dd className={v ? "" : "text-[#b2a896]"}>{v ?? "Belum dipilih"}</dd></div>;
}
