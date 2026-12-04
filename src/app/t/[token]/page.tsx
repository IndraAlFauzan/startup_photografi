"use client";
import * as React from "react";
import { useParams, useSearchParams } from "next/navigation";
import { CalendarPlus, Camera, Check, CheckCircle2, CreditCard, FileUp, FlaskConical, FolderOpen, ImageIcon, MapPin, MessageCircle, Printer, Sparkles, Star, Upload, X } from "lucide-react";
import { Container, NotFound, SButton, field, rp } from "@/components/site/kit";
import { useDB, useNow } from "@/data/store";
import { bookingByToken, customerMessage, customerPayRemaining, customerUploadFiles, customerUploadProof, submitReview } from "@/data/actions";
import { acceptedPhotographer, fmtLocal, outstanding, paidAmount } from "@/domain/rules";
import { ymdLocal } from "@/domain/booking-engine";
import { TZ_LABEL, type TxMethod } from "@/domain/types";
import { cn } from "@/lib/utils";

export default function TrackingPage() {
  return <React.Suspense fallback={null}><Tracking /></React.Suspense>;
}

type Flash = { ok: boolean; message: string } | null;

function Tracking() {
  const { db, ix } = useDB();
  const t = useNow();
  const tok = String(useParams().token ?? "");
  const fresh = useSearchParams().get("baru") === "1";
  const b = bookingByToken(tok);
  const [flash, setFlash] = React.useState<Flash>(null);
  const [invoice, setInvoice] = React.useState(false);
  const show = (r: { ok: boolean; message: string }) => { setFlash(r); window.scrollTo({ top: 0, behavior: "smooth" }); };
  if (!b) return (
    <Container className="max-w-[560px] py-24 text-center">
      <h1 className="font-display text-3xl">Link tidak berlaku</h1>
      <p className="mt-3 text-[var(--s-muted)]">Link mungkin salah ketik atau sudah diganti oleh admin. Minta link baru lewat nomor WhatsApp yang dipakai saat booking.</p>
      <SButton href="/site/cek" className="mt-6">Minta link baru</SButton>
    </Container>
  );
  const c = ix.customer.get(b.customerId)!, loc = ix.loc.get(b.locationId)!, reg = ix.region.get(loc.regionId)!, pkg = ix.pkg.get(b.packageId)!;
  const ev = b.eventId ? ix.event.get(b.eventId) : undefined;
  const tz = reg.tz, tzl = TZ_LABEL[tz];
  const ph = acceptedPhotographer(ix, b.id);
  const phName = ph ? db.freelancers.find((f) => f.id === ph.freelancerId)?.name.split(" ")[0] : undefined;
  const folder = ix.folder.get(b.id);
  const paid = paidAmount(ix, b.id), rest = outstanding(ix, b);
  const pendingProof = (ix.txByBooking.get(b.id) ?? []).find((x) => x.status === "processing");
  const inv = db.invoices.find((i) => i.bookingId === b.id);
  const s = Date.parse(b.start), e = Date.parse(b.end);
  const cancelled = !!b.exception;

  // Progres yang dipahami pelanggan (bukan status internal mentah)
  const stage = b.status === "delivered" ? 4 : ["editing_queue", "editing", "editing_done"].includes(b.status) ? 3 : b.status === "in_session" || b.status === "session_done" ? 2 : ph ? 1 : 0;
  const steps = [
    { label: "Booking terkonfirmasi", sub: fmtLocal(b.bookedAt, tz, { day: "numeric", month: "short" }), icon: CheckCircle2 },
    { label: "Fotografer dipastikan", sub: ph ? phName : "Sedang dicarikan", icon: Camera },
    { label: "Sesi foto", sub: fmtLocal(s, tz, { day: "numeric", month: "short" }), icon: ImageIcon },
    { label: "Editing", sub: b.status === "editing_done" ? "Selesai, menunggu dikirim" : stage >= 3 ? `${b.editedFiles}/${pkg.edited} foto` : `±${pkg.etaDays} hari`, icon: Sparkles },
    { label: "Foto dikirim", sub: b.deliveredAt ? fmtLocal(b.deliveredAt, tz, { day: "numeric", month: "short" }) : b.editingDue ? `Est. ${fmtLocal(b.editingDue, tz, { day: "numeric", month: "short" })}` : "", icon: FolderOpen },
  ];
  const days = Math.round((Date.parse(ymdLocal(s, tz)) - Date.parse(ymdLocal(t, tz))) / 86_400_000);
  const headline = cancelled ? (b.exception === "cancelled" ? "Booking dibatalkan" : "Sesi tidak terlaksana") : b.status === "delivered" ? "Fotomu sudah siap" : stage === 3 ? "Fotomu sedang diedit" : stage === 2 ? "Sesi sedang/baru berlangsung" : days <= 0 ? "Sesimu hari ini" : days === 1 ? "Sesimu besok" : `${days} hari lagi menuju sesimu`;

  const ics = () => {
    const f = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//photo-ops//ID", "BEGIN:VEVENT", `UID:${b.id}@${db.settings.business.domain}`, `DTSTAMP:${f(t)}`, `DTSTART:${f(s)}`, `DTEND:${f(e)}`, `SUMMARY:Sesi foto ${pkg.name}`, `LOCATION:${(b.customAddress ?? `${loc.name}, ${loc.address}`).replace(/,/g, "\\,")}`, `DESCRIPTION:Titik temu: ${loc.meetingPoint.replace(/,/g, "\\,")}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], { type: "text/calendar" })); a.download = `sesi-foto-${b.id}.ics`; a.click(); URL.revokeObjectURL(a.href);
  };
  const updates = [
    ...db.messages.filter((m) => m.bookingId === b.id && m.recipient === "customer" && m.status !== "failed").map((m) => ({ at: m.at, text: m.event, sub: "Dikirim ke WhatsApp" })),
    ...(ix.txByBooking.get(b.id) ?? []).filter((x) => x.status === "success").map((x) => ({ at: x.at, text: `Pembayaran ${rp(x.amount)} diterima`, sub: x.method })),
    ...b.reschedules.map((r) => ({ at: r.at, text: "Jadwal diubah", sub: `Jadwal baru ${fmtLocal(r.to.start, tz, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} ${tzl}` })),
  ].sort((x, y) => y.at.localeCompare(x.at));

  return (
    <div className="pb-20 pt-8 md:pt-12">
      <Container className="max-w-[1040px]">
        {fresh ? <div className="mb-6 flex gap-3 rounded-2xl bg-[#e3efe8] p-4 text-sm text-[#1f5f3b]"><CheckCircle2 className="size-5 shrink-0" /><div><div className="font-medium">Pembayaran berhasil — jadwalmu sudah terkunci.</div>Simpan halaman ini. Link yang sama juga dikirim ke WhatsApp {c.phone}.</div></div> : null}
        {flash ? <div role="status" className={cn("mb-6 flex items-start justify-between gap-3 rounded-2xl p-4 text-sm", flash.ok ? "bg-[#e3efe8] text-[#1f5f3b]" : "bg-[#fbe9e1] text-[#8a2f12]")}>{flash.message}<button type="button" onClick={() => setFlash(null)} aria-label="Tutup"><X className="size-4" /></button></div> : null}

        <header>
          <p className="text-sm text-[var(--s-muted)]">Halo, {c.name.split(" ")[0]} · Pesanan <span className="font-mono">{b.id}</span></p>
          <h1 className="mt-2 font-display text-[clamp(2rem,4.5vw,3.25rem)] font-medium leading-[1.05]">{headline}</h1>
          <p className="mt-2 text-[15px] text-[var(--s-muted)]">{pkg.name}{ev ? ` · ${ev.name}` : ""}</p>
        </header>

        {!cancelled ? (
          <ol className="mt-8 grid grid-cols-5 gap-1" aria-label="Progres pesanan">
            {steps.map((st, i) => (
              <li key={st.label} className="min-w-0" aria-current={i === stage ? "step" : undefined}>
                <div className={cn("h-1.5 rounded-full", i < stage || stage === 4 ? "bg-[var(--s-accent)]" : i === stage ? "bg-[color-mix(in_srgb,var(--s-accent)_45%,transparent)]" : "bg-[var(--s-line)]")} />
                <div className={cn("mt-3 flex items-center gap-1.5 text-xs font-medium sm:text-sm", i > stage && "text-[#b2a896]")}>{i < stage || stage === 4 ? <Check className="size-3.5 shrink-0 text-[var(--s-accent)]" /> : <st.icon className="hidden size-3.5 shrink-0 sm:block" />}<span className="truncate">{st.label}</span></div>
                <div className="mt-0.5 hidden truncate text-xs text-[var(--s-muted)] sm:block">{st.sub}</div>
              </li>
            ))}
          </ol>
        ) : <div className="mt-6 rounded-2xl bg-[var(--s-soft)] p-5 text-sm">Booking ini tidak aktif. Untuk pertanyaan refund atau jadwal ulang, hubungi kami lewat WhatsApp.</div>}

        <div className="mt-10 grid gap-5 md:grid-cols-[1.35fr_1fr]">
          <div className="flex min-w-0 flex-col gap-5">
            <Card title="Sesi foto" icon={Camera}>
              <div className="font-display text-2xl">{fmtLocal(s, tz, { weekday: "long", day: "numeric", month: "long" })}</div>
              <div className="mt-0.5 text-[15px]">{fmtLocal(s, tz, { hour: "2-digit", minute: "2-digit" })}–{fmtLocal(e, tz, { hour: "2-digit", minute: "2-digit" })} {tzl} · {b.durationMin} menit</div>
              <div className="mt-4 grid gap-3 border-t border-[var(--s-line)] pt-4 text-sm sm:grid-cols-2">
                <div><div className="text-xs text-[var(--s-muted)]">Lokasi</div>{b.customAddress ? <div className="font-medium">{b.customAddress}</div> : <><div className="font-medium">{loc.name}</div><div className="text-[var(--s-muted)]">{loc.address}</div></>}</div>
                <div><div className="text-xs text-[var(--s-muted)]">Titik temu</div><div>{loc.meetingPoint}</div>{loc.access ? <div className="mt-1 text-[var(--s-muted)]">{loc.access}</div> : null}</div>
                <div><div className="text-xs text-[var(--s-muted)]">Fotografer</div><div>{ph ? `${phName} — akan menghubungimu H-1 lewat WhatsApp` : "Sedang kami pastikan. Kamu akan diberi tahu lewat WhatsApp."}</div></div>
                <div><div className="text-xs text-[var(--s-muted)]">Paket</div><div>{pkg.photos} file · {pkg.edited} foto edit · selesai ±{pkg.etaDays} hari</div></div>
              </div>
              {!cancelled && s > t ? <div className="mt-4 flex flex-wrap gap-2">
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.customAddress ?? loc.name + " " + loc.address)}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm ring-1 ring-[var(--s-line)] hover:ring-[var(--s-ink)]"><MapPin className="size-4" />Buka peta</a>
                <button type="button" onClick={ics} className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm ring-1 ring-[var(--s-line)] hover:ring-[var(--s-ink)]"><CalendarPlus className="size-4" />Simpan ke kalender</button>
              </div> : null}
            </Card>

            <Results b={b} folder={folder} rest={rest} pkgEdited={pkg.edited} onFlash={show} tok={tok} />

            <Requests tok={tok} disabled={cancelled || b.status === "delivered"} onFlash={show} reschedule={db.settings.booking.reschedule} canReschedule={!cancelled && s - t > 2 * 86_400_000} />

            {b.status === "delivered" ? <Review tok={tok} bookingId={b.id} onFlash={show} /> : null}
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <Payment total={b.price.total} paid={paid} rest={rest} due={b.finalDue} tz={tz} pendingProof={pendingProof?.amount} tok={tok} onFlash={show} disabled={cancelled} methods={db.settings.payment.methods.filter((m) => m !== "Manual" && m !== "Transfer bank")} onInvoice={() => setInvoice(true)} hasInvoice={!!inv} />
            <Card title="Kabar terbaru" icon={MessageCircle}>
              <ol className="space-y-4">{updates.slice(0, 8).map((u, i) => (
                <li key={i} className="relative pl-5 text-sm before:absolute before:left-0 before:top-1.5 before:size-2 before:rounded-full before:bg-[var(--s-line)] first:before:bg-[var(--s-accent)]">
                  <div>{u.text}</div><div className="text-xs text-[var(--s-muted)]">{fmtLocal(u.at, tz, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} {tzl} · {u.sub}</div>
                </li>))}
                {!updates.length ? <li className="text-sm text-[var(--s-muted)]">Belum ada kabar.</li> : null}
              </ol>
            </Card>
            <p className="px-1 text-xs leading-relaxed text-[var(--s-muted)]">Link ini pribadi. Jangan dibagikan ke orang lain. Bila link tersebar, minta admin menggantinya.</p>
          </div>
        </div>
      </Container>
      {invoice && inv ? <InvoiceView onClose={() => setInvoice(false)} invId={inv.id} issued={inv.issuedAt} b={b} name={c.name} phone={c.phone} pkgName={pkg.name} locName={`${loc.name}, ${reg.city}`} paid={paid} rest={rest} /> : null}
    </div>
  );
}

function Card({ title, icon: Icon, children, action }: { title: string; icon: typeof Camera; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-[var(--s-card)] p-5 ring-1 ring-[var(--s-line)] md:p-6" aria-label={title}>
      <div className="mb-4 flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-[var(--s-muted)]"><Icon className="size-4" />{title}</h2>{action}</div>
      {children}
    </section>
  );
}

function Payment({ total, paid, rest, due, tz, pendingProof, tok, onFlash, disabled, methods, onInvoice, hasInvoice }: { total: number; paid: number; rest: number; due: string; tz: string; pendingProof?: number; tok: string; onFlash: (r: { ok: boolean; message: string }) => void; disabled: boolean; methods: TxMethod[]; onInvoice: () => void; hasInvoice: boolean }) {
  const [mode, setMode] = React.useState<null | "gateway" | "proof">(null);
  const [method, setMethod] = React.useState<TxMethod>(methods[0] ?? "QRIS");
  const [amount, setAmount] = React.useState(String(rest));
  const [file, setFile] = React.useState<File | null>(null);
  const pct = total ? Math.min(100, Math.round((paid / total) * 100)) : 0;
  return (
    <Card title="Pembayaran" icon={CreditCard} action={hasInvoice ? <button type="button" onClick={onInvoice} className="text-sm underline underline-offset-4">Invoice</button> : null}>
      <div className="flex items-baseline justify-between"><span className="font-display text-2xl">{rp(paid)}</span><span className="text-sm text-[var(--s-muted)]">dari {rp(total)}</span></div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--s-soft)]"><div className="h-full rounded-full bg-[var(--s-accent)]" style={{ width: `${pct}%` }} /></div>
      {rest > 0 ? (
        <>
          <p className="mt-3 text-sm">Sisa <span className="font-medium">{rp(rest)}</span> · paling lambat {fmtLocal(due, tz, { day: "numeric", month: "long" })}</p>
          {pendingProof ? <p className="mt-3 rounded-xl bg-[#fbf4e6] p-3 text-sm text-[#6d4f1f]">Bukti transfer {rp(pendingProof)} sedang diperiksa admin.</p> : null}
          {!disabled && !pendingProof ? (
            mode === null ? (
              <div className="mt-4 grid gap-2"><SButton onClick={() => setMode("gateway")}>Lunasi sekarang</SButton><SButton variant="ghost" onClick={() => setMode("proof")}><FileUp className="size-4" />Unggah bukti transfer</SButton></div>
            ) : mode === "gateway" ? (
              <div className="mt-4 rounded-xl bg-[var(--s-soft)] p-4">
                <div className="flex flex-wrap gap-2">{methods.map((m) => <label key={m} className={cn("cursor-pointer rounded-full px-3 py-1.5 text-sm ring-1", method === m ? "bg-[var(--s-ink)] text-white ring-[var(--s-ink)]" : "bg-[var(--s-card)] ring-[var(--s-line)]")}><input type="radio" className="sr-only" checked={method === m} onChange={() => setMethod(m)} />{m}</label>)}</div>
                <p className="mt-3 flex gap-1.5 text-xs text-[#6d4f1f]"><FlaskConical className="size-3.5 shrink-0" />Simulasi: gateway belum terhubung, tidak ada dana yang ditarik.</p>
                <div className="mt-3 flex gap-2"><SButton onClick={() => { const r = customerPayRemaining(tok, method); onFlash(r); if (r.ok) setMode(null); }}>Simulasikan bayar {rp(rest)}</SButton><SButton variant="ghost" onClick={() => setMode(null)}>Batal</SButton></div>
              </div>
            ) : (
              <form className="mt-4 grid gap-3 rounded-xl bg-[var(--s-soft)] p-4" onSubmit={(ev) => { ev.preventDefault(); const r = customerUploadProof(tok, Number(amount.replace(/\D/g, "")), file?.name ?? ""); onFlash(r); if (r.ok) setMode(null); }}>
                <label className="grid gap-1 text-sm font-medium">Nominal transfer<input className={field} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
                <label className="grid gap-1 text-sm font-medium">Foto bukti transfer<input type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-sm file:mr-3 file:rounded-full file:border-0 file:bg-[var(--s-ink)] file:px-4 file:py-2 file:text-white" /></label>
                <p className="text-xs text-[var(--s-muted)]">Bukti hanya dilihat admin keuangan. Dalam simulasi, hanya nama file yang dicatat.</p>
                <div className="flex gap-2"><SButton type="submit" disabled={!file}><Upload className="size-4" />Kirim bukti</SButton><SButton variant="ghost" onClick={() => setMode(null)}>Batal</SButton></div>
              </form>
            )
          ) : null}
        </>
      ) : <p className="mt-3 flex items-center gap-1.5 text-sm text-[#1f5f3b]"><CheckCircle2 className="size-4" />Lunas. Terima kasih!</p>}
    </Card>
  );
}

function Results({ b, folder, rest, pkgEdited, tok, onFlash }: { b: NonNullable<ReturnType<typeof bookingByToken>>; folder?: { status: string; counts: { customer: number; edited: number }; shared: { customer: boolean } }; rest: number; pkgEdited: number; tok: string; onFlash: (r: { ok: boolean; message: string }) => void }) {
  const ref = React.useRef<HTMLInputElement>(null);
  const ready = b.status === "delivered" && !!folder?.shared.customer;
  return (
    <Card title="Foto & file" icon={FolderOpen}>
      {ready ? (
        rest > 0 ? <p className="text-sm">Foto sudah selesai. Akses folder dibuka setelah pelunasan {rp(rest)}.</p> : (
          <div>
            <div className="font-display text-xl">{b.editedFiles} foto edit siap diunduh</div>
            <p className="mt-1 text-sm text-[var(--s-muted)]">Folder Google Drive pribadi atas nama pesanan ini.</p>
            <p className="mt-3 flex gap-1.5 rounded-xl bg-[#fbf4e6] p-3 text-xs text-[#6d4f1f]"><FlaskConical className="size-3.5 shrink-0" />Integrasi Google Drive masih simulasi, sehingga belum ada folder sungguhan untuk dibuka. Setelah kredensial Drive dihubungkan, tombol di sini membuka folder asli.</p>
          </div>
        )
      ) : b.status === "delivered" ? <p className="text-sm">Foto sudah dikirim. Akses folder sedang disiapkan admin.</p>
        : ["editing", "editing_done", "editing_queue"].includes(b.status) ? (
          <div><div className="flex items-baseline justify-between text-sm"><span>Progres editing</span><span className="tabular-nums">{b.editedFiles}/{pkgEdited}</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--s-soft)]"><div className="h-full rounded-full bg-[var(--s-accent)]" style={{ width: `${Math.min(100, (b.editedFiles / pkgEdited) * 100)}%` }} /></div><p className="mt-2 text-sm text-[var(--s-muted)]">Hasil dibagikan di sini setelah semua foto selesai dicek.</p></div>
        ) : <p className="text-sm text-[var(--s-muted)]">Hasil foto akan muncul di sini setelah sesi dan proses editing selesai.</p>}
      {b.status !== "delivered" && !b.exception ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--s-line)] pt-4 text-sm">
          <span className="text-[var(--s-muted)]">Punya referensi pose / konsep?{folder?.counts.customer ? ` ${folder.counts.customer} file sudah terunggah.` : ""}</span>
          <input ref={ref} type="file" multiple accept="image/*" className="sr-only" onChange={(e) => { const n = e.target.files?.length ?? 0; if (n) onFlash(customerUploadFiles(tok, n)); e.target.value = ""; }} />
          <SButton variant="ghost" onClick={() => ref.current?.click()}><Upload className="size-4" />Unggah referensi</SButton>
        </div>
      ) : null}
    </Card>
  );
}

function Requests({ tok, disabled, onFlash, reschedule, canReschedule }: { tok: string; disabled: boolean; onFlash: (r: { ok: boolean; message: string }) => void; reschedule: string; canReschedule: boolean }) {
  const [mode, setMode] = React.useState<null | "message" | "reschedule">(null);
  const [text, setText] = React.useState("");
  const send = () => { const r = customerMessage(tok, text, mode === "reschedule" ? "reschedule" : "message"); onFlash(r); if (r.ok) { setText(""); setMode(null); } };
  return (
    <Card title="Butuh bantuan?" icon={MessageCircle}>
      {mode ? (
        <div className="grid gap-3">
          {mode === "reschedule" ? <p className="text-sm text-[var(--s-muted)]">{reschedule} Tulis tanggal & jam yang kamu inginkan — admin akan mengecek ketersediaan lalu mengonfirmasi lewat WhatsApp. Jadwal belum berubah sebelum dikonfirmasi.</p> : null}
          <textarea className={cn(field, "h-28 py-3")} value={text} onChange={(e) => setText(e.target.value)} placeholder={mode === "reschedule" ? "Contoh: Sabtu 12 Des, jam 09.00 atau 10.00" : "Tulis pertanyaanmu"} maxLength={600} />
          <div className="flex gap-2"><SButton onClick={send} disabled={!text.trim()}>Kirim</SButton><SButton variant="ghost" onClick={() => setMode(null)}>Batal</SButton></div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <SButton variant="ghost" onClick={() => setMode("message")}>Kirim pesan ke tim</SButton>
          {!disabled ? <SButton variant="ghost" onClick={() => setMode("reschedule")} disabled={!canReschedule}>Ajukan ubah jadwal</SButton> : null}
          {!disabled && !canReschedule ? <p className="w-full text-xs text-[var(--s-muted)]">Perubahan jadwal kurang dari H-2 hanya lewat WhatsApp admin.</p> : null}
        </div>
      )}
    </Card>
  );
}

function Review({ tok, bookingId, onFlash }: { tok: string; bookingId: string; onFlash: (r: { ok: boolean; message: string }) => void }) {
  const { db } = useDB();
  const mine = (db.reviews ?? []).find((r) => r.bookingId === bookingId);
  const [rating, setRating] = React.useState(0); const [text, setText] = React.useState("");
  return (
    <Card title="Ulasan" icon={Star}>
      {mine ? <div className="text-sm"><div className="flex gap-0.5 text-[#c78a1c]">{Array.from({ length: 5 }, (_, i) => <Star key={i} className={cn("size-4", i < mine.rating ? "fill-current" : "opacity-25")} />)}</div><p className="mt-2">{mine.text || "(tanpa komentar)"}</p><p className="mt-2 text-xs text-[var(--s-muted)]">{mine.status === "pending" ? "Terima kasih! Ulasan akan tampil di website setelah ditinjau." : mine.status === "approved" ? "Tampil di website." : "Terima kasih atas masukanmu."}</p></div> : (
        <div className="grid gap-3">
          <p className="text-sm text-[var(--s-muted)]">Bagaimana pengalamanmu? Ulasan membantu calon pelanggan lain.</p>
          <div className="flex gap-1" role="radiogroup" aria-label="Rating">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} bintang`} onClick={() => setRating(n)} className="grid size-10 place-items-center rounded-full hover:bg-[var(--s-soft)]"><Star className={cn("size-6 text-[#c78a1c]", n <= rating && "fill-current")} /></button>)}</div>
          <textarea className={cn(field, "h-24 py-3")} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ceritakan sedikit (opsional)" maxLength={500} />
          <SButton onClick={() => onFlash(submitReview(tok, rating, text))} disabled={!rating} className="justify-self-start">Kirim ulasan</SButton>
        </div>
      )}
    </Card>
  );
}

function InvoiceView({ onClose, invId, issued, b, name, phone, pkgName, locName, paid, rest }: { onClose: () => void; invId: string; issued: string; b: NonNullable<ReturnType<typeof bookingByToken>>; name: string; phone: string; pkgName: string; locName: string; paid: number; rest: number }) {
  const { db } = useDB();
  const biz = db.settings.business;
  React.useEffect(() => { const f = (e: KeyboardEvent) => e.key === "Escape" && onClose(); document.addEventListener("keydown", f); return () => document.removeEventListener("keydown", f); }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={`Invoice ${invId}`} className="fixed inset-0 z-[100] overflow-y-auto bg-black/50 p-4 print:static print:bg-white print:p-0" onClick={onClose}>
      <div className="mx-auto max-w-[640px] rounded-2xl bg-white p-8 text-[#1d1a16] print:rounded-none print:p-0" onClick={(e) => e.stopPropagation()} id="invoice-print">
        <div className="flex items-start justify-between gap-4"><div><div className="font-display text-2xl">{biz.name}</div><div className="text-xs text-[#6b6358]">{biz.legalName} · {biz.address}</div></div><div className="text-right"><div className="text-xs uppercase tracking-wide text-[#6b6358]">Invoice</div><div className="font-mono text-sm">{invId}</div><div className="text-xs text-[#6b6358]">{fmtLocal(issued, "Asia/Jakarta", { day: "numeric", month: "long", year: "numeric" })}</div></div></div>
        <div className="mt-6 text-sm"><div className="text-xs text-[#6b6358]">Ditagihkan kepada</div><div>{name} · {phone}</div><div className="text-[#6b6358]">Booking {b.id}</div></div>
        <table className="mt-6 w-full text-sm"><tbody>
          <tr className="border-b border-[#e4dccf]"><td className="py-2">{pkgName}<div className="text-xs text-[#6b6358]">{locName}</div></td><td className="py-2 text-right">{rp(b.price.base)}</td></tr>
          {b.price.addOns.map((a) => <tr key={a.id} className="border-b border-[#e4dccf]"><td className="py-2">{a.name}</td><td className="py-2 text-right">{rp(a.price)}</td></tr>)}
          {b.price.discount ? <tr className="border-b border-[#e4dccf]"><td className="py-2">Diskon {b.price.promoCode}</td><td className="py-2 text-right">−{rp(b.price.discount)}</td></tr> : null}
          <tr><td className="pt-3 font-medium">Total</td><td className="pt-3 text-right font-medium">{rp(b.price.total)}</td></tr>
          <tr><td className="text-[#6b6358]">Sudah dibayar</td><td className="text-right text-[#6b6358]">{rp(paid)}</td></tr>
          <tr><td className="font-medium">Sisa tagihan</td><td className="text-right font-medium">{rp(rest)}</td></tr>
        </tbody></table>
        <div className="mt-8 flex gap-2 print:hidden"><SButton onClick={() => window.print()}><Printer className="size-4" />Cetak / simpan PDF</SButton><SButton variant="ghost" onClick={onClose}>Tutup</SButton></div>
      </div>
    </div>
  );
}
