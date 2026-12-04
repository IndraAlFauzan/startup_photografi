"use client";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, ChevronRight, GraduationCap, Lock, MapPin, ShieldCheck, Tag } from "lucide-react";
import { Container, DiscountBadge, Photo, SButton, field, rp } from "@/components/site/kit";
import { PackageCard, packageCover } from "@/components/site/package-card";
import { useDB, useNow } from "@/data/store";
import { createReservation } from "@/data/actions";
import { bestPromo, customLocation, offersAt, quote, regionsWithService, slotsFor, ymdLocal, ISLAND } from "@/domain/booking-engine";
import { fmtLocal } from "@/domain/rules";
import { SERVICE_COPY } from "@/lib/photos";
import type { ServiceType, TxMethod } from "@/domain/types";
import { TZ_LABEL } from "@/domain/types";
import { cn } from "@/lib/utils";

const STEPS = ["Paket", "Lokasi", "Jadwal", "Tambahan", "Data diri", "Pembayaran"] as const;
const SERVICES: ServiceType[] = ["Wisuda", "Prewedding", "Wedding", "Couple", "Family", "Personal", "Event", "Corporate"];

export default function BookingPage() {
  return <React.Suspense fallback={<Container className="py-24 text-[var(--s-muted)]">Memuat…</Container>}><Wizard /></React.Suspense>;
}

function Wizard() {
  const { db, ix, v } = useDB();
  const t = useNow();
  const sp = useSearchParams();
  const router = useRouter();
  const top = React.useRef<HTMLDivElement>(null);

  const init = React.useMemo(() => {
    const ev = sp.get("event") ? ix.event.get(sp.get("event")!) : undefined;
    const pkg = sp.get("pkg") ? ix.pkg.get(sp.get("pkg")!) : undefined;
    const svc = SERVICES.find((s) => s === sp.get("svc")) ?? pkg?.service;
    const city = ev ? ix.loc.get(ev.locationId)!.regionId : sp.get("city") && ix.region.get(sp.get("city")!) ? sp.get("city")! : "";
    return { eventId: ev?.id, city, svc, pkgId: pkg && pkg.active ? pkg.id : undefined, date: sp.get("date") ?? "" };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [step, setStep] = React.useState(init.pkgId ? (init.eventId ? 2 : 1) : 0);
  const [svc, setSvc] = React.useState<ServiceType | undefined>(init.svc);
  const [pkgId, setPkgId] = React.useState<string | undefined>(init.pkgId);
  const [eventId, setEventId] = React.useState<string | undefined>(init.eventId);
  const [city, setCity] = React.useState(init.city);
  const [address, setAddress] = React.useState("");
  const [ymd, setYmd] = React.useState<string>(init.date);
  const [start, setStart] = React.useState<number | undefined>();
  const [addOnIds, setAddOnIds] = React.useState<string[]>([]);
  const [name, setName] = React.useState(""); const [phone, setPhone] = React.useState(""); const [email, setEmail] = React.useState(""); const [note, setNote] = React.useState("");
  const [promoInput, setPromoInput] = React.useState(""); const [promoManual, setPromoManual] = React.useState<string | null>(null);
  const [payFull, setPayFull] = React.useState(false);
  const methods = db.settings.payment.methods.filter((m) => m !== "Manual");
  const [method, setMethod] = React.useState<TxMethod>(methods[0] ?? "QRIS");
  const [agree, setAgree] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const ev = eventId ? ix.event.get(eventId) : undefined;
  const pkg = pkgId ? ix.pkg.get(pkgId) : undefined;
  const loc = ev ? ix.loc.get(ev.locationId) : city ? customLocation(db, city) : undefined;
  const region = city ? ix.region.get(city) : undefined;
  const tz = region?.tz ?? "Asia/Jakarta";
  const offer = loc && pkg ? offersAt(db, ix, loc.id, eventId).find((o) => o.pkg.id === pkg.id) : undefined;
  const addOns = offer ? db.addOns.filter((a) => a.active && a.packageIds.includes(offer.pkg.id) && (!a.locationIds.length || a.locationIds.includes(loc!.id))) : [];
  const today = ymdLocal(t, tz);
  // Promo: otomatis pakai yang paling hemat, kecuali pelanggan mengetik/menghapus kode sendiri.
  const sub = offer ? offer.price + addOns.filter((a) => addOnIds.includes(a.id)).reduce((s, a) => s + a.price, 0) : 0;
  const auto = offer ? bestPromo(db, offer.pkg, sub, ymd || today, loc?.id, eventId) : null;
  const promoCode = promoManual !== null ? promoManual : auto?.promo.code ?? "";
  const q = offer && loc ? quote(db, ix, { locationId: loc.id, packageId: offer.pkg.id, addOnIds, promoCode: promoCode || undefined, payFull, eventId, ymd: ymd || undefined }) : null;
  const dates = React.useMemo(() => {
    if (ev) { const out: string[] = []; for (let d = Date.parse(ev.start + "T00:00:00Z"); d <= Date.parse(ev.end + "T00:00:00Z"); d += 86_400_000) { const s = new Date(d).toISOString().slice(0, 10); if (s >= today) out.push(s); } return out; }
    return Array.from({ length: 21 }, (_, i) => new Date(Date.parse(today + "T00:00:00Z") + i * 86_400_000).toISOString().slice(0, 10));
  }, [ev, today]);
  // Dihitung ulang hanya bila lokasi/paket/tanggal/data berubah (bukan setiap ketikan di form).
  const minute = Math.floor(t / 60_000);
  const slots = React.useMemo(() => (loc && offer && ymd ? slotsFor(db, ix, { locationId: loc.id, packageId: offer.pkg.id, ymd, eventId }, t) : []), [loc?.id, offer?.pkg.id, ymd, eventId, v, minute]); // eslint-disable-line react-hooks/exhaustive-deps
  const slot = slots.find((s) => s.start === start);

  const go = (n: number) => { setErr(null); setStep(n); requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" })); };
  const phoneOk = /^0\d{9,13}$/.test(phone.replace(/\D/g, "").replace(/^62/, "0"));
  const emailOk = !email || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
  const done = [!!pkg, !!offer && (!!ev || address.trim().length >= 8), !!slot?.ok, true, !!name.trim() && phoneOk && emailOk, agree];
  const canNext = done[step];

  const submit = () => {
    if (!loc || !offer || start === undefined) return;
    setBusy(true);
    const r = createReservation({ locationId: loc.id, packageId: offer.pkg.id, start, eventId, addOnIds, promoCode: promoCode || undefined, payFull, name, phone, email: email || undefined, note: note || undefined, method, customAddress: ev ? undefined : address });
    setBusy(false);
    if (!r.ok) { if (/jadwal|tidak tersedia/i.test(r.message)) { setStart(undefined); go(2); } setErr(r.message); return; }
    router.push(`/site/bayar/${r.payToken}`);
  };

  const pkgs = db.packages.filter((p) => p.active && (ev ? ev.packageIds.includes(p.id) : !p.eventId) && (ev || !svc || p.service === svc));
  const regions = React.useMemo(() => regionsWithService(db, ix), [v]); // eslint-disable-line react-hooks/exhaustive-deps
  const spots = city && pkg ? db.locations.filter((l) => l.active && l.regionId === city && l.type !== "Lokasi pelanggan" && pkg.locations.some((x) => x.locationId === l.id)).slice(0, 8) : [];

  return (
    <div className="pb-32 pt-8 md:pb-16 md:pt-12">
      <Container>
        <div ref={top} className="scroll-mt-28" />
        <h1 className="reveal font-display text-[clamp(2rem,4vw,3rem)] font-medium leading-tight">Booking sesi foto</h1>
        <p className="reveal mt-1 text-[15px] text-[var(--s-muted)] [animation-delay:80ms]">Pilih paket, tentukan lokasimu sendiri, lalu kunci jadwal dengan DP.</p>
        <ol className="-mx-5 mt-6 flex gap-1 overflow-x-auto px-5 pb-1 md:mx-0 md:px-0" aria-label="Langkah booking">
          {STEPS.map((s, i) => { if (i === 1 && ev) return null; const reachable = i <= step || done.slice(0, i).every(Boolean); return (
            <li key={s} className="shrink-0"><button type="button" disabled={!reachable} onClick={() => go(i)} aria-current={i === step ? "step" : undefined}
              className={cn("flex h-9 items-center gap-2 rounded-full pl-1.5 pr-3.5 text-sm transition-colors duration-300", i === step ? "bg-[var(--s-ink)] text-white" : reachable ? "hover:bg-[var(--s-soft)]" : "text-[#b9b5ae]")}>
              <span className={cn("grid size-6 place-items-center rounded-full text-xs transition-colors", i === step ? "bg-white/15" : i < step && done[i] ? "bg-[var(--s-accent)] text-white" : "ring-1 ring-current/30")}>{i < step && done[i] ? <Check className="size-3.5" /> : ev && i > 1 ? i : i + 1}</span>{s}
            </button></li>
          ); })}
        </ol>

        <div className={cn("mt-6 grid gap-8", step > 0 && "lg:grid-cols-[1fr_360px]")}>
          <div key={step} className="step-in min-w-0">
            {err ? <div role="alert" className="mb-4 rounded-xl bg-[#fdecea] px-4 py-3 text-sm text-[#a12a17]">{err}</div> : null}

            {step === 0 ? (
              <section aria-labelledby="h-pkg">
                {ev ? (
                  <div className="mb-8 flex flex-col gap-3 rounded-2xl bg-[var(--s-soft)] p-5 sm:flex-row sm:items-center">
                    <GraduationCap className="size-6 shrink-0" />
                    <div className="flex-1 text-sm">
                      <div className="font-medium">Booking untuk {ev.name}</div>
                      <div className="text-[var(--s-muted)]">Sesi foto di {ix.loc.get(ev.locationId)!.name} pada hari wisuda ({fmtLocal(ev.start + "T05:00:00Z", tz, { day: "numeric", month: "short" })}{ev.end !== ev.start ? ` – ${fmtLocal(ev.end + "T05:00:00Z", tz, { day: "numeric", month: "short" })}` : ""}). Lokasi tidak perlu diisi.</div>
                    </div>
                    <button type="button" onClick={() => { setEventId(undefined); setPkgId(undefined); setStart(undefined); setYmd(""); router.replace("/site/booking"); }} className="self-start text-sm font-medium underline underline-offset-4 sm:self-center">Pakai lokasi sendiri</button>
                  </div>
                ) : null}
                <h2 id="h-pkg" className="font-display text-2xl">{ev ? `Paket untuk ${ev.name}` : "Pilih paket"}</h2>
                {!ev ? <div role="tablist" className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:px-0">
                  {[undefined, ...SERVICES.filter((s) => db.packages.some((p) => p.active && !p.eventId && p.service === s))].map((s) => (
                    <button key={s ?? "all"} type="button" role="tab" aria-selected={svc === s} onClick={() => setSvc(s)} className={cn("h-10 shrink-0 rounded-full px-4 text-sm font-medium transition-colors", svc === s ? "bg-[var(--s-ink)] text-white" : "ring-1 ring-[var(--s-line)] hover:ring-[var(--s-ink)]")}>{s ? SERVICE_COPY[s].title : "Semua"}</button>
                  ))}
                </div> : null}
                <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {pkgs.map((p, i) => (
                    <div key={p.id} className="reveal" style={{ animationDelay: `${Math.min(i, 6) * 60}ms` }}>
                      <PackageCard p={p} selected={pkgId === p.id} regionId={ev ? undefined : city || undefined} price={ev ? p.locations.find((l) => l.locationId === ev.locationId)?.price : undefined}
                        onPick={() => { setPkgId(p.id); setAddOnIds([]); setStart(undefined); setPromoManual(null); go(ev ? 2 : 1); }} />
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {step === 1 && pkg && !ev ? (
              <section aria-labelledby="h-lok" className="max-w-2xl">
                <h2 id="h-lok" className="font-display text-2xl">Di mana sesi fotomu?</h2>
                <p className="mt-1 text-sm text-[var(--s-muted)]">Pilih kota agar kami menugaskan fotografer lokal, lalu tulis tempatnya. Harga mengikuti kota.</p>
                <div className="mt-5 text-sm font-medium">Kota</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {Object.values(regions.reduce<Record<string, typeof regions>>((m, r) => { (m[ISLAND[r.province] ?? "Lainnya"] ??= []).push(r); return m; }, {})).flat().map((r) => (
                    <button key={r.id} type="button" aria-pressed={city === r.id} onClick={() => { setCity(r.id); setStart(undefined); }}
                      className={cn("h-10 rounded-full px-4 text-sm transition-colors", city === r.id ? "bg-[var(--s-ink)] text-white" : "ring-1 ring-[var(--s-line)] hover:ring-[var(--s-ink)]")}>{r.city}</button>
                  ))}
                </div>
                {city && offer ? (
                  <div className="pop mt-6">
                    <label className="grid gap-1.5 text-sm font-medium" htmlFor="addr">Alamat atau nama tempat
                      <span className="-mt-1 text-xs font-normal text-[var(--s-muted)]">Contoh: rumah, kafe, taman, atau kampus. Tambahkan patokan agar fotografer mudah menemukan.</span>
                    </label>
                    <textarea id="addr" className={cn(field, "mt-2 h-28 py-3")} value={address} onChange={(e) => setAddress(e.target.value)} maxLength={300} placeholder={`Contoh: Taman Kota ${region?.city}, pintu masuk utama dekat parkiran`} aria-invalid={!!address && address.trim().length < 8} />
                    {spots.length ? <div className="mt-3"><div className="text-xs text-[var(--s-muted)]">Spot favorit di {region?.city}:</div><div className="mt-1.5 flex flex-wrap gap-1.5">{spots.map((l) => <button key={l.id} type="button" onClick={() => setAddress(`${l.name}, ${region?.city}`)} className="inline-flex items-center gap-1 rounded-full bg-[var(--s-soft)] px-3 py-1.5 text-xs hover:bg-[var(--s-line)]"><MapPin className="size-3" />{l.name}</button>)}</div></div> : null}
                    <p className="mt-4 rounded-xl bg-[var(--s-soft)] p-3 text-xs leading-relaxed text-[var(--s-muted)]">Biaya tiket masuk atau izin lokasi (bila ada) ditanggung pemesan. Fotografer akan menghubungimu H-1 untuk memastikan titik temu.</p>
                  </div>
                ) : city ? <p className="mt-6 text-sm text-[#a12a17]">Paket ini belum tersedia di {region?.city}.</p> : null}
              </section>
            ) : null}

            {step === 2 && loc && offer ? (
              <section aria-labelledby="h-jdw">
                <h2 id="h-jdw" className="font-display text-2xl">Pilih tanggal & jam</h2>
                <p className="mt-1 text-sm text-[var(--s-muted)]">Waktu dalam {TZ_LABEL[tz]} ({region?.city}). Sesi {offer.durationMin} menit.</p>
                <div className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-2 md:mx-0 md:px-0" role="listbox" aria-label="Tanggal">
                  {dates.map((d) => { const dt = Date.parse(d + "T05:00:00Z"); return (
                    <button key={d} type="button" role="option" aria-selected={ymd === d} onClick={() => { setYmd(d); setStart(undefined); }}
                      className={cn("flex w-16 shrink-0 flex-col items-center rounded-2xl py-2.5 text-sm transition-all duration-200", ymd === d ? "scale-105 bg-[var(--s-ink)] text-white" : "ring-1 ring-[var(--s-line)] hover:ring-[var(--s-ink)]")}>
                      <span className="text-xs opacity-70">{new Intl.DateTimeFormat("id-ID", { weekday: "short", timeZone: "UTC" }).format(dt)}</span><span className="font-display text-xl">{d.slice(8)}</span><span className="text-xs opacity-70">{new Intl.DateTimeFormat("id-ID", { month: "short", timeZone: "UTC" }).format(dt)}</span>
                    </button>
                  ); })}
                </div>
                {!ev ? <label className="mt-2 inline-flex items-center gap-2 text-sm text-[var(--s-muted)]">Tanggal lain <input type="date" min={today} value={ymd} onChange={(e) => { setYmd(e.target.value); setStart(undefined); }} className="h-9 rounded-lg border border-[var(--s-line)] bg-white px-2 text-[var(--s-ink)]" /></label> : null}
                {ymd ? (
                  slots.length ? (
                    <div key={ymd} className="step-in">
                      <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                        {slots.map((s) => (
                          <button key={s.start} type="button" disabled={!s.ok} onClick={() => setStart(s.start)} aria-pressed={start === s.start} title={s.reason}
                            className={cn("flex h-14 flex-col items-center justify-center rounded-xl text-sm transition-all duration-200", start === s.start ? "scale-105 bg-[var(--s-ink)] text-white" : s.ok ? "ring-1 ring-[var(--s-line)] hover:ring-[var(--s-ink)]" : "cursor-not-allowed text-[#c4c0b9] line-through decoration-1 ring-1 ring-dashed ring-[var(--s-line)]")}>
                            <span className="font-medium tabular-nums">{s.label}</span>
                            {s.ok && s.left === 1 ? <span className={cn("text-[11px]", start === s.start ? "text-white/75" : "text-[#d9442b]")}>slot terakhir</span> : !s.ok ? <span className="text-[11px]">{s.reason === "Sudah lewat" ? "lewat" : "penuh"}</span> : null}
                          </button>
                        ))}
                      </div>
                      {!slots.some((s) => s.ok) ? <p className="mt-3 text-sm text-[#a12a17]">Tidak ada jam tersedia di tanggal ini. Coba tanggal lain.</p> : null}
                      <p className="mt-3 text-xs text-[var(--s-muted)]">Jam dicoret sudah lewat batas pemesanan (minimal 3 jam sebelumnya) atau semua fotografer di {region?.city} sedang bertugas.</p>
                    </div>
                  ) : <p className="mt-5 text-sm text-[var(--s-muted)]">Tidak ada sesi di tanggal ini.</p>
                ) : <p className="mt-5 text-sm text-[var(--s-muted)]">Pilih tanggal untuk melihat jam yang tersedia.</p>}
              </section>
            ) : null}

            {step === 3 && offer ? (
              <section aria-labelledby="h-add" className="max-w-2xl">
                <h2 id="h-add" className="font-display text-2xl">Mau tambah sesuatu?</h2>
                <p className="mt-1 text-sm text-[var(--s-muted)]">Opsional. Bisa dilewati.</p>
                <div className="mt-4 grid gap-2">
                  {addOns.map((a) => { const on = addOnIds.includes(a.id); return (
                    <label key={a.id} className={cn("flex cursor-pointer items-center gap-3 rounded-xl p-4 ring-1 transition-shadow", on ? "ring-2 ring-[var(--s-ink)]" : "ring-[var(--s-line)] hover:ring-[var(--s-ink)]")}>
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
                  <label className="grid gap-1.5 text-sm font-medium">Nomor WhatsApp<input className={field} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="0812xxxxxxxx" aria-invalid={!!phone && !phoneOk} />{phone && !phoneOk ? <span className="text-xs font-normal text-[#a12a17]">Format nomor belum benar, contoh 081234567890</span> : null}</label>
                  <label className="grid gap-1.5 text-sm font-medium">Email <span className="-mt-1 text-xs font-normal text-[var(--s-muted)]">Opsional, untuk salinan invoice</span><input className={field} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" aria-invalid={!emailOk} />{!emailOk ? <span className="text-xs font-normal text-[#a12a17]">Format email belum benar</span> : null}</label>
                  <label className="grid gap-1.5 text-sm font-medium">Catatan untuk fotografer <span className="-mt-1 text-xs font-normal text-[var(--s-muted)]">Opsional — jumlah orang, konsep, fakultas, dll.</span><textarea className={cn(field, "h-24 py-3")} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></label>
                </div>
              </section>
            ) : null}

            {step === 5 && q && offer && loc && slot ? (
              <section aria-labelledby="h-pay" className="max-w-xl">
                <h2 id="h-pay" className="font-display text-2xl">Pembayaran</h2>
                {q.promo ? <div className="pop mt-4 flex items-center gap-3 rounded-2xl bg-[#fdecea] p-4 text-sm text-[#8f2414]"><Tag className="size-5 shrink-0" /><span className="flex-1">Promo <strong>{q.promo.code}</strong> terpasang — kamu hemat <strong>{rp(q.snapshot.discount)}</strong>.</span><button type="button" className="underline" onClick={() => { setPromoManual(""); setPromoInput(""); }}>Lepas</button></div> : null}
                <fieldset className="mt-5"><legend className="text-sm font-medium">Bayar sekarang</legend>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {[false, ...(db.settings.booking.allowFullPayment ? [true] : [])].map((full) => { const amt = full ? q.snapshot.total : q.snapshot.dp; return (
                      <label key={String(full)} className={cn("cursor-pointer rounded-xl p-4 ring-1 transition-shadow", payFull === full ? "ring-2 ring-[var(--s-ink)]" : "ring-[var(--s-line)]")}>
                        <input type="radio" name="pf" className="sr-only" checked={payFull === full} onChange={() => setPayFull(full)} />
                        <span className="block text-sm text-[var(--s-muted)]">{full ? "Lunas sekarang" : `DP ${q.snapshot.dpPercent}%`}</span><span className="block font-display text-2xl">{rp(amt)}</span>
                        <span className="mt-1 block text-xs text-[var(--s-muted)]">{full ? "Tidak perlu pelunasan lagi" : `Sisa ${rp(q.snapshot.total - q.snapshot.dp)} ${slot.start - t < db.settings.booking.finalDueDays * 86_400_000 ? "sebelum sesi dimulai" : `paling lambat H-${db.settings.booking.finalDueDays}`}`}</span>
                      </label>
                    ); })}
                  </div>
                </fieldset>
                <fieldset className="mt-5"><legend className="text-sm font-medium">Metode</legend>
                  <div className="mt-2 flex flex-wrap gap-2">{methods.map((m) => (
                    <label key={m} className={cn("cursor-pointer rounded-full px-4 py-2 text-sm ring-1 transition-colors", method === m ? "bg-[var(--s-ink)] text-white ring-[var(--s-ink)]" : "ring-[var(--s-line)]")}><input type="radio" name="m" className="sr-only" checked={method === m} onChange={() => setMethod(m)} />{m}</label>
                  ))}</div>
                </fieldset>
                {!q.promo ? <div className="mt-5"><label className="text-sm font-medium" htmlFor="promo">Kode promo</label>
                  <div className="mt-2 flex gap-2"><input id="promo" className={cn(field, "uppercase")} value={promoInput} onChange={(e) => setPromoInput(e.target.value)} placeholder="Opsional" />
                    <SButton variant="ghost" onClick={() => setPromoManual(promoInput.trim().toUpperCase())} disabled={!promoInput.trim()} className="h-12 shrink-0">Pakai</SButton></div>
                  {promoManual && q.promoError ? <p className="mt-1.5 text-sm text-[#a12a17]">{q.promoError}</p> : null}
                  {promoManual === "" && auto ? <button type="button" onClick={() => setPromoManual(null)} className="mt-1.5 text-sm underline">Pakai lagi promo {auto.promo.code} (hemat {rp(auto.discount)})</button> : null}
                </div> : null}
                <label className="mt-6 flex gap-3 rounded-xl bg-[var(--s-soft)] p-4 text-sm leading-relaxed">
                  <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--s-ink)]" />
                  <span>Saya setuju dengan kebijakan: {db.settings.booking.cancellation} {db.settings.booking.reschedule}</span>
                </label>
                <SButton onClick={submit} disabled={!agree || busy || (!!promoManual && !q.promo)} size="lg" className="mt-5 hidden w-full lg:flex"><Lock className="size-4" />Kunci jadwal & bayar {rp(q.payNow)}</SButton>
                <p className="mt-3 flex items-center gap-1.5 text-xs text-[var(--s-muted)]"><ShieldCheck className="size-3.5" />Jadwal belum terkunci sampai kamu menekan tombol di atas.</p>
              </section>
            ) : null}

            {step > 0 ? (
              <div className="mt-8 hidden items-center justify-between border-t border-[var(--s-line)] pt-5 lg:flex">
                <button type="button" onClick={() => go(ev && step === 2 ? 0 : step - 1)} className="inline-flex items-center gap-1.5 text-sm font-medium"><ArrowLeft className="size-4" />Kembali</button>
                {step < 5 ? <SButton onClick={() => go(step + 1)} disabled={!canNext} size="lg">{step === 3 && !addOnIds.length ? "Lewati" : "Lanjut"}<ChevronRight className="size-4" /></SButton> : null}
              </div>
            ) : null}
          </div>

          {step > 0 ? (
            <aside className="hidden self-start lg:sticky lg:top-28 lg:block" aria-label="Ringkasan pesanan">
              <div className="overflow-hidden rounded-3xl ring-1 ring-[var(--s-line)]">
                {pkg ? <div className="relative"><Photo id={packageCover(pkg)} alt="" w={700} className="aspect-[16/9]" sizes="360px" />{q?.promo ? <DiscountBadge className="absolute left-3 top-3">Promo {q.promo.code}</DiscountBadge> : null}</div> : null}
                <div className="p-5">
                  <div className="font-display text-xl">{pkg?.name ?? "Ringkasan"}</div>
                  <dl className="mt-4 space-y-3 text-sm">
                    <Row k="Kota" v={region?.city} />
                    <Row k="Lokasi" v={ev ? `${ev.name} — ${loc?.name}` : address.trim() || undefined} />
                    <Row k="Jadwal" v={slot ? `${fmtLocal(slot.start, tz, { weekday: "long", day: "numeric", month: "long" })}, ${slot.label}–${fmtLocal(slot.end, tz, { hour: "2-digit", minute: "2-digit" })} ${TZ_LABEL[tz]}` : undefined} />
                  </dl>
                  {q ? (
                    <dl className="mt-5 space-y-2 border-t border-[var(--s-line)] pt-4 text-sm">
                      <div className="flex justify-between"><dt>Paket</dt><dd>{rp(q.snapshot.base)}</dd></div>
                      {q.snapshot.addOns.map((a) => <div key={a.id} className="flex justify-between text-[var(--s-muted)]"><dt>{a.name}</dt><dd>+{rp(a.price)}</dd></div>)}
                      {q.snapshot.discount ? <div className="flex justify-between text-[#d9442b]"><dt>Promo {q.snapshot.promoCode}</dt><dd>−{rp(q.snapshot.discount)}</dd></div> : null}
                      <div className="flex justify-between border-t border-[var(--s-line)] pt-2 font-medium"><dt>Total</dt><dd className="font-display text-lg">{rp(q.snapshot.total)}</dd></div>
                      <div className="flex justify-between text-[var(--s-muted)]"><dt>Dibayar sekarang</dt><dd>{rp(q.payNow)}</dd></div>
                    </dl>
                  ) : <p className="mt-4 text-xs text-[var(--s-muted)]">Harga muncul setelah kota dipilih.</p>}
                </div>
              </div>
              <p className="mt-3 px-1 text-xs leading-relaxed text-[var(--s-muted)]">Harga dikunci saat checkout dan tidak berubah walau harga katalog diperbarui.</p>
            </aside>
          ) : null}
        </div>
      </Container>

      {step > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--s-line)] bg-white/95 px-5 py-3 backdrop-blur lg:hidden">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => go(ev && step === 2 ? 0 : step - 1)} className="grid size-12 shrink-0 place-items-center rounded-full ring-1 ring-[var(--s-line)]" aria-label="Kembali"><ArrowLeft className="size-5" /></button>
            <div className="min-w-0 flex-1"><div className="truncate text-xs text-[var(--s-muted)]">{pkg?.name}</div><div className="font-display text-xl">{q ? rp(step === 5 ? q.payNow : q.snapshot.total) : "—"}</div></div>
            {step === 5 ? <SButton onClick={submit} disabled={!agree || busy || (!!promoManual && !q?.promo)} size="lg"><Lock className="size-4" />Bayar</SButton>
              : <SButton onClick={() => go(step + 1)} disabled={!canNext} size="lg">{step === 3 && !addOnIds.length ? "Lewati" : "Lanjut"}</SButton>}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Row({ k, v }: { k: string; v?: string }) {
  return <div><dt className="text-xs text-[var(--s-muted)]">{k}</dt><dd className={cn("break-words", v ? "" : "text-[#b9b5ae]")}>{v ?? "Belum diisi"}</dd></div>;
}
