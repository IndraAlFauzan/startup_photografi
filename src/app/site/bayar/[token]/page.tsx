"use client";
import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, Check, Clock, Copy, FlaskConical, Loader2 } from "lucide-react";
import { Container, NotFound, SButton, rp } from "@/components/site/kit";
import { useDB, useNow } from "@/data/store";
import { cancelReservation, expireReservations, payReservation, reservationByPayToken } from "@/data/actions";
import { fmtLocal } from "@/domain/rules";
import { TZ_LABEL } from "@/domain/types";

export default function Bayar() {
  const { db, ix } = useDB();
  const t = useNow(1000);
  const router = useRouter();
  const tok = String(useParams().token ?? "");
  const r = reservationByPayToken(tok);
  const [state, setState] = React.useState<"idle" | "processing">("idle");
  const [msg, setMsg] = React.useState<string | null>(null);
  const minute = Math.floor(t / 60_000);
  React.useEffect(() => { expireReservations(); }, [minute]);
  if (!r) return <NotFound />;
  void db;
  const loc = ix.loc.get(r.locationId)!, pkg = ix.pkg.get(r.packageId)!, reg = ix.region.get(loc.regionId)!;
  const ev = r.eventId ? ix.event.get(r.eventId) : undefined;
  const left = Math.max(0, Date.parse(r.expiresAt) - t);
  const hh = Math.floor(left / 3_600_000), mm = Math.floor((left % 3_600_000) / 60_000), ss = Math.floor((left % 60_000) / 1000);
  const booking = r.bookingId ? ix.booking.get(r.bookingId) : undefined;
  const va = "8808" + r.phone.replace(/\D/g, "").slice(-10).padStart(10, "0");

  const pay = () => {
    setState("processing"); setMsg(null);
    // jeda singkat meniru callback gateway; status tetap ditentukan oleh payReservation
    setTimeout(() => { const x = payReservation(r.id); setState("idle"); if (x.ok && x.token) router.push(`/t/${x.token}?baru=1`); else setMsg(x.message); }, 900);
  };

  return (
    <div className="pb-16 pt-10 md:pt-14">
      <Container className="max-w-[880px]">
        {r.status === "paid" && booking ? (
          <div className="rounded-3xl bg-[var(--s-card)] p-8 text-center ring-1 ring-[var(--s-line)]"><Check className="mx-auto size-10 text-[#1f5f3b]" /><h1 className="mt-3 font-display text-3xl">Pembayaran sudah diterima</h1><SButton href={`/t/${booking.trackingToken}`} className="mt-6">Buka halaman pesanan</SButton></div>
        ) : r.status === "late_payment" ? (
          <div className="rounded-3xl bg-[var(--s-card)] p-8 ring-1 ring-[var(--s-line)]"><AlertTriangle className="size-8 text-[#a8431c]" /><h1 className="mt-3 font-display text-3xl">Pembayaran sedang kami periksa</h1><p className="mt-2 text-[var(--s-muted)]">Pembayaran masuk setelah batas waktu sehingga jadwal tidak otomatis dikonfirmasi. Admin akan memeriksa ketersediaan slot dan menghubungi {r.phone} lewat WhatsApp untuk konfirmasi atau refund penuh.</p></div>
        ) : r.status === "expired" ? (
          <div className="rounded-3xl bg-[var(--s-card)] p-8 ring-1 ring-[var(--s-line)]"><Clock className="size-8 text-[var(--s-muted)]" /><h1 className="mt-3 font-display text-3xl">Waktu pembayaran habis</h1><p className="mt-2 text-[var(--s-muted)]">Slot sudah dilepas. Jangan transfer ke instruksi lama. Silakan pilih jadwal lagi — kalau jamnya masih kosong, kamu bisa memesan ulang.</p><SButton href={`/site/booking?pkg=${r.packageId}&city=${reg.id}${r.eventId ? `&event=${r.eventId}` : ""}`} className="mt-6">Pilih jadwal lagi</SButton></div>
        ) : (
          <div className="grid gap-6 md:grid-cols-[1.2fr_1fr]">
            <div className="rounded-3xl bg-[var(--s-card)] p-6 ring-1 ring-[var(--s-line)] md:p-8">
              <div className="flex items-center justify-between gap-3"><h1 className="font-display text-2xl md:text-3xl">Selesaikan pembayaran</h1><span className="rounded-full bg-[var(--s-soft)] px-3 py-1 font-mono text-sm tabular-nums" aria-live="off">{String(hh).padStart(2, "0")}:{String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}</span></div>
              <p className="mt-1 text-sm text-[var(--s-muted)]">Bayar sebelum {fmtLocal(r.expiresAt, "Asia/Jakarta", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} WIB. Setelah itu slot dilepas.</p>
              <div className="mt-6 text-sm text-[var(--s-muted)]">{r.payFull ? "Total pembayaran" : `DP ${r.price?.dpPercent ?? db.settings.booking.dpPercent}%`}</div>
              <div className="font-display text-4xl">{rp(r.amount)}</div>
              <div className="mt-6 rounded-2xl border border-dashed border-[#d9b98a] bg-[#fbf4e6] p-4 text-sm text-[#6d4f1f]"><div className="flex items-center gap-2 font-medium"><FlaskConical className="size-4" />Mode simulasi</div><p className="mt-1">Payment gateway belum terhubung. Instruksi di bawah adalah contoh dan <strong>tidak dapat dipakai membayar</strong>. Gunakan tombol simulasi untuk meniru notifikasi pembayaran berhasil.</p></div>
              {r.method === "QRIS" ? (
                <div className="mt-5 flex flex-col items-center gap-2 rounded-2xl bg-white p-5 ring-1 ring-[var(--s-line)]">
                  <div aria-hidden className="grid size-44 grid-cols-[repeat(21,1fr)] gap-px opacity-30">{Array.from({ length: 441 }, (_, i) => <span key={i} className={(i * 7919 + r.id.length * 31) % 5 < 2 ? "bg-black" : ""} />)}</div>
                  <span className="text-xs text-[var(--s-muted)]">Contoh tampilan QRIS — bukan kode yang bisa dipindai</span>
                </div>
              ) : r.method === "Virtual Account" ? (
                <div className="mt-5 rounded-2xl bg-white p-5 ring-1 ring-[var(--s-line)]"><div className="text-xs text-[var(--s-muted)]">Nomor Virtual Account (contoh)</div><div className="mt-1 flex items-center justify-between gap-3 font-mono text-xl tracking-wider">{va.replace(/(\d{4})/g, "$1 ").trim()}<button type="button" onClick={() => navigator.clipboard?.writeText(va)} className="grid size-9 place-items-center rounded-full ring-1 ring-[var(--s-line)]" aria-label="Salin nomor"><Copy className="size-4" /></button></div></div>
              ) : (
                <div className="mt-5 rounded-2xl bg-white p-5 text-sm ring-1 ring-[var(--s-line)]">Transfer ke rekening resmi yang tercantum di invoice. Setelah transfer, pembayaran dicek oleh admin — sistem tidak mengonfirmasi otomatis tanpa bukti.</div>
              )}
              {msg ? <p role="alert" className="mt-4 rounded-xl bg-[#fbe9e1] px-4 py-3 text-sm text-[#8a2f12]">{msg}</p> : null}
              <SButton onClick={pay} disabled={state === "processing"} size="lg" className="mt-6 w-full">{state === "processing" ? <><Loader2 className="size-4 animate-spin" />Menunggu konfirmasi gateway…</> : "Simulasikan pembayaran berhasil"}</SButton>
              <button type="button" onClick={() => { const x = cancelReservation(tok); setMsg(x.message); }} className="mt-3 w-full text-center text-sm text-[var(--s-muted)] underline underline-offset-4">Batalkan & lepas slot</button>
            </div>
            <aside className="self-start rounded-3xl bg-[var(--s-soft)] p-6 text-sm">
              <div className="text-xs uppercase tracking-wide text-[var(--s-muted)]">Pesanan {r.id}</div>
              <div className="mt-2 font-display text-xl">{pkg.name}</div>
              <dl className="mt-4 space-y-3">
                <div><dt className="text-xs text-[var(--s-muted)]">Lokasi</dt><dd>{ev ? `${ev.name} — ${loc.name}` : r.customAddress ?? loc.name}, {reg.city}</dd></div>
                <div><dt className="text-xs text-[var(--s-muted)]">Jadwal</dt><dd>{fmtLocal(r.start, reg.tz, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}<br />{fmtLocal(r.start, reg.tz, { hour: "2-digit", minute: "2-digit" })}–{fmtLocal(r.end, reg.tz, { hour: "2-digit", minute: "2-digit" })} {TZ_LABEL[reg.tz]}</dd></div>
                <div><dt className="text-xs text-[var(--s-muted)]">Atas nama</dt><dd>{r.customerName} · {r.phone}</dd></div>
                {r.price ? <div className="border-t border-[var(--s-line)] pt-3"><div className="flex justify-between"><dt>Total</dt><dd>{rp(r.price.total)}</dd></div>{!r.payFull ? <div className="flex justify-between text-[var(--s-muted)]"><dt>Pelunasan nanti</dt><dd>{rp(r.price.total - r.amount)}</dd></div> : null}</div> : null}
              </dl>
            </aside>
          </div>
        )}
      </Container>
    </div>
  );
}
