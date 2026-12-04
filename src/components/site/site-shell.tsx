"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, FlaskConical, Menu, MessageCircle, Tag, X } from "lucide-react";
import { activePromos, ymdLocal } from "@/domain/booking-engine";
import { useNow } from "@/data/store";
import { SERVICE_COPY } from "@/lib/photos";
import type { ServiceType } from "@/domain/types";
import { useDB } from "@/data/store";
import { Container, SButton } from "./kit";
import { cn } from "@/lib/utils";

const NAV = [{ href: "/site#layanan", label: "Layanan" }, { href: "/site#kota", label: "Kota" }, { href: "/site/portfolio", label: "Portfolio" }, { href: "/site#faq", label: "FAQ" }];

/** Shell website publik + halaman tracking. Terpisah total dari tampilan admin. */
export function SiteShell({ children }: { children: React.ReactNode }) {
  const { db } = useDB();
  const pathname = usePathname();
  const biz = db.settings.business;
  const [open, setOpen] = React.useState(false);
  const t = useNow();
  const promos = activePromos(db, ymdLocal(t, "Asia/Jakarta"));
  const onPaket = pathname.startsWith("/site/paket");
  const [scrolled, setScrolled] = React.useState(false);
  const overHero = pathname === "/site";
  React.useEffect(() => { const f = () => setScrolled(window.scrollY > 40); f(); window.addEventListener("scroll", f, { passive: true }); return () => window.removeEventListener("scroll", f); }, []);
  React.useEffect(() => setOpen(false), [pathname]);
  const light = overHero && !scrolled && !open;
  const isTracking = pathname.startsWith("/t/");
  const wa = `https://wa.me/62${biz.phone.replace(/\D/g, "").replace(/^0/, "")}?text=${encodeURIComponent("Halo, saya ingin bertanya tentang sesi foto.")}`;
  return (
    <div className="site min-h-dvh font-sans antialiased" style={{ ["--s-accent" as string]: biz.accent }}>
      <a href="#konten" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[90] focus:rounded-full focus:bg-white focus:px-4 focus:py-2">Lewati ke konten</a>
      <div className="relative z-[60] flex items-center justify-center gap-2 bg-[#efe2c9] px-4 py-1.5 text-center text-xs text-[#6d4f1f]"><FlaskConical className="size-3.5 shrink-0" />Website demo — pembayaran & WhatsApp disimulasikan. <Link href="/" className="font-medium underline">Ke dashboard admin</Link></div>
      {!isTracking && promos.length ? <PromoBar promos={promos} /> : null}
      <header className={cn("sticky top-0 z-50 transition-colors duration-300", light ? "bg-transparent text-white" : "bg-[color-mix(in_srgb,var(--s-bg)_92%,transparent)] text-[var(--s-ink)] shadow-[0_1px_0_var(--s-line)] backdrop-blur", overHero && "-mb-[72px]")}>
        <Container className="flex h-[72px] items-center gap-6">
          <Link href="/site" className="flex items-center gap-2.5">
            <span className={cn("grid size-9 place-items-center rounded-full font-display text-lg", light ? "bg-white/15 ring-1 ring-white/40" : "bg-[var(--s-accent)] text-white")}>{biz.name[0]}</span>
            <span className="font-display text-lg leading-none">{biz.name.replace(/ Photography$/, "")}<span className="block text-[11px] font-sans tracking-wide opacity-70">Photography</span></span>
          </Link>
          {!isTracking ? <nav aria-label="Menu utama" className="ml-auto hidden items-center gap-7 text-sm lg:flex">
            <Link href="/site/paket" aria-current={onPaket ? "page" : undefined} className={cn("relative inline-flex h-10 items-center gap-1.5 rounded-full px-4 font-medium ring-1 transition-colors", light ? "ring-white/60 hover:bg-white/10" : onPaket ? "bg-[var(--s-soft)] ring-[var(--s-ink)]" : "ring-[var(--s-line)] hover:ring-[var(--s-ink)]")}><Tag className="size-4" />Paket & harga{promos.length ? <span className="absolute -right-1.5 -top-1.5 rounded-full bg-[#d9442b] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">Promo</span> : null}</Link>
            {NAV.map((n) => <Link key={n.href} href={n.href} className="opacity-85 hover:opacity-100">{n.label}</Link>)}<Link href="/site/cek" className="opacity-85 hover:opacity-100">Cek pesanan</Link></nav> : <span className="ml-auto" />}
          <SButton href="/site/booking" variant={light ? "light" : "solid"} className="hidden sm:inline-flex">Booking sesi</SButton>
          {!isTracking ? <Link href="/site/paket" className={cn("relative ml-auto inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium ring-1 sm:ml-0 lg:hidden", light ? "ring-white/60" : "ring-[var(--s-line)]")}><Tag className="size-3.5" />Paket{promos.length ? <span aria-hidden className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-[#d9442b] ring-2 ring-white" /> : null}</Link> : null}
          {!isTracking ? <button type="button" aria-label={open ? "Tutup menu" : "Buka menu"} aria-expanded={open} onClick={() => setOpen((o) => !o)} className="grid size-10 place-items-center rounded-full lg:hidden">{open ? <X className="size-5" /> : <Menu className="size-5" />}</button> : null}
        </Container>
        {open ? (
          <nav aria-label="Menu" className="border-t border-[var(--s-line)] bg-[var(--s-bg)] px-5 pb-6 pt-2 lg:hidden">
            {[{ href: "/site/paket", label: "Paket & harga" }, ...NAV, { href: "/site/cek", label: "Cek pesanan" }].map((n) => <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="block border-b border-[var(--s-line)] py-3.5 font-display text-xl">{n.label}</Link>)}
            <SButton href="/site/booking" size="lg" className="mt-5 w-full">Booking sesi</SButton>
          </nav>
        ) : null}
      </header>
      <main id="konten" key={pathname} className="page-in">{children}</main>
      <footer className="mt-24 border-t border-[var(--s-line)] bg-[var(--s-ink)] text-[#e9e1d4]">
        <Container className="grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div><div className="font-display text-2xl">{biz.name}</div><p className="mt-3 max-w-sm text-sm leading-relaxed text-[#b9ae9e]">{db.settings.website.about}</p></div>
          <div className="text-sm"><div className="mb-3 font-semibold text-white">Layanan</div>{["Wisuda", "Prewedding", "Wedding", "Family", "Personal"].map((s) => <Link key={s} href={`/site/layanan/${s.toLowerCase()}`} className="block py-1 text-[#b9ae9e] hover:text-white">{s === "Family" ? "Keluarga" : s}</Link>)}</div>
          <div className="text-sm"><div className="mb-3 font-semibold text-white">Bantuan</div><Link href="/site/cek" className="block py-1 text-[#b9ae9e] hover:text-white">Cek pesanan saya</Link><Link href="/site#faq" className="block py-1 text-[#b9ae9e] hover:text-white">FAQ & kebijakan</Link><a href={wa} target="_blank" rel="noopener noreferrer" className="block py-1 text-[#b9ae9e] hover:text-white">WhatsApp admin</a></div>
          <div className="text-sm text-[#b9ae9e]"><div className="mb-3 font-semibold text-white">Kontak</div><p>{biz.phone}</p><p>{biz.email}</p><p className="mt-2">{biz.address}</p></div>
        </Container>
        <Container className="flex flex-wrap justify-between gap-2 border-t border-white/10 py-5 text-xs text-[#8d8374]"><span>© 2026 {biz.legalName}</span><span>Foto contoh: fotografer Indonesia di Unsplash · Pembayaran: QRIS, Virtual Account, transfer bank</span></Container>
      </footer>
      {!isTracking && !pathname.startsWith("/site/booking") && !pathname.startsWith("/site/bayar") ? <a href={wa} target="_blank" rel="noopener noreferrer" aria-label="Tanya lewat WhatsApp" className="fixed bottom-5 right-5 z-50 flex h-12 items-center gap-2 rounded-full bg-[#1f8f4e] pl-4 pr-5 text-sm font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,.18)] hover:brightness-110"><MessageCircle className="size-5" /><span className="hidden sm:inline">Tanya via WhatsApp</span></a> : null}
    </div>
  );
}

/** Satu baris pengumuman promo di atas header, berganti otomatis. */
function PromoBar({ promos }: { promos: ReturnType<typeof activePromos> }) {
  const { ix } = useDB();
  const [i, setI] = React.useState(0);
  const [hidden, setHidden] = React.useState(false);
  React.useEffect(() => { if (promos.length < 2) return; const id = setInterval(() => setI((x) => (x + 1) % promos.length), 5000); return () => clearInterval(id); }, [promos.length]);
  if (hidden) return null;
  const p = promos[i % promos.length]!;
  const svcs = Array.from(new Set(p.packageIds.map((id) => ix.pkg.get(id)?.service).filter(Boolean))) as ServiceType[];
  const what = svcs.length ? `paket ${svcs.map((s) => SERVICE_COPY[s].title).join(" & ")}` : "semua paket";
  const value = p.type === "percent" ? `Diskon ${p.value}%` : `Hemat Rp${(p.value / 1000).toLocaleString("id-ID")} rb`;
  const until = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(Date.parse(p.end + "T05:00:00Z"));
  return (
    <div className="relative z-[55] bg-[var(--s-ink)] text-white">
      <Link key={p.id} href={`/site/paket${svcs.length === 1 ? `?svc=${svcs[0]}` : ""}`} className="page-in flex items-center justify-center gap-2 px-10 py-2 text-center text-[13px] hover:underline">
        <span className="rounded-full bg-[#d9442b] px-2 py-0.5 text-[11px] font-semibold">{value}</span>
        <span className="truncate">{what} · s/d {until}</span>
        <ArrowRight className="size-3.5 shrink-0" />
      </Link>
      <button type="button" onClick={() => setHidden(true)} aria-label="Tutup pengumuman" className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"><X className="size-3.5" /></button>
    </div>
  );
}
