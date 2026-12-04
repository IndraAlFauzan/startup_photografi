"use client";
import * as React from "react";
import Link from "next/link";
import { MessageCircle, ShieldCheck } from "lucide-react";
import { Container, SButton, field } from "@/components/site/kit";
import { resendTrackingLinks } from "@/data/actions";

export default function Cek() {
  const [phone, setPhone] = React.useState("");
  const [res, setRes] = React.useState<{ ok: boolean; message: string } | null>(null);
  const [wait, setWait] = React.useState(0);
  React.useEffect(() => { if (!wait) return; const id = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(id); }, [wait]);
  const submit = (e: React.FormEvent) => { e.preventDefault(); const r = resendTrackingLinks(phone); setRes(r); if (r.ok) setWait(60); };
  return (
    <div className="pb-20 pt-14 md:pt-20">
      <Container className="max-w-[560px]">
        <h1 className="font-display text-[clamp(2.25rem,5vw,3.25rem)] font-medium leading-tight">Cek pesanan</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--s-muted)]">Masukkan nomor WhatsApp yang dipakai saat booking. Kami akan mengirim ulang link halaman pesananmu ke nomor itu.</p>
        <form onSubmit={submit} className="mt-8 grid gap-3">
          <label className="grid gap-1.5 text-sm font-medium">Nomor WhatsApp<input className={field} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="0812xxxxxxxx" /></label>
          <SButton type="submit" size="lg" disabled={!phone.trim() || wait > 0}><MessageCircle className="size-4" />{wait ? `Kirim ulang dalam ${wait} dtk` : "Kirim link ke WhatsApp"}</SButton>
        </form>
        {res ? <p role="status" className={`mt-4 rounded-xl px-4 py-3 text-sm ${res.ok ? "bg-[#e3efe8] text-[#1f5f3b]" : "bg-[#fbe9e1] text-[#8a2f12]"}`}>{res.message}</p> : null}
        <div className="mt-8 flex gap-3 rounded-2xl bg-[var(--s-soft)] p-5 text-sm leading-relaxed text-[var(--s-muted)]">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-[var(--s-ink)]" />
          <p>Demi keamanan, detail pesanan tidak ditampilkan di halaman ini dan nomor booking saja tidak cukup untuk membukanya. Link pribadi hanya dikirim ke WhatsApp pemesan.</p>
        </div>
        <p className="mt-6 text-xs text-[var(--s-muted)]">Mode demo: pesan WhatsApp disimulasikan. Isi pesan yang “terkirim” bisa dilihat di <Link href="/komunikasi/riwayat" className="underline">admin → Riwayat pesan</Link>.</p>
      </Container>
    </div>
  );
}
