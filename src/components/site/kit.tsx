"use client";
/** Komponen website publik: gaya editorial hangat (krem, serif, foto besar, satu warna aksen). */
import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { img } from "@/lib/photos";
import { cn } from "@/lib/utils";

/** Foto dengan latar hangat sebagai cadangan selama/ bila gambar gagal dimuat. */
export function Photo({ id, alt, w = 1200, className, priority, sizes }: { id: string; alt: string; w?: number; className?: string; priority?: boolean; sizes?: string }) {
  const [ok, setOk] = React.useState(true);
  return (
    <span className={cn("relative block overflow-hidden bg-[linear-gradient(135deg,#d9c9b0,#a8907a)]", className)}>
      {ok ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img(id, w)} srcSet={`${img(id, Math.round(w / 2))} ${Math.round(w / 2)}w, ${img(id, w)} ${w}w`} sizes={sizes ?? "100vw"} alt={alt} loading={priority ? "eager" : "lazy"} decoding="async"
          onError={() => setOk(false)} className="absolute inset-0 size-full object-cover" />
      ) : <span className="sr-only">{alt}</span>}
    </span>
  );
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn("inline-flex items-center gap-2 rounded-full bg-[color-mix(in_srgb,var(--s-accent)_10%,white)] py-1.5 pl-2.5 pr-4 text-[15px] font-semibold text-[var(--s-accent)]", className)}>
      <span aria-hidden className="size-2 rounded-full bg-[var(--s-accent)]" />{children}
    </p>
  );
}
export function H2({ children, className }: { children: React.ReactNode; className?: string }) {
  return <h2 className={cn("font-display text-[clamp(1.75rem,3.2vw,2.75rem)] font-medium leading-[1.08]", className)}>{children}</h2>;
}
export function Container({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-[1200px] px-5 md:px-8", className)}>{children}</div>;
}
export function SectionHead({ eyebrow, title, sub, action }: { eyebrow?: string; title: React.ReactNode; sub?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4 md:mb-10">
      <div className="max-w-2xl">{eyebrow ? <Eyebrow className="mb-4">{eyebrow}</Eyebrow> : null}<H2>{title}</H2>{sub ? <p className="mt-4 text-[17px] leading-relaxed text-[var(--s-muted)]">{sub}</p> : null}</div>
      {action}
    </div>
  );
}

type BtnProps = { href?: string; onClick?: () => void; children: React.ReactNode; variant?: "solid" | "ghost" | "light" | "accent"; size?: "md" | "lg"; className?: string; type?: "button" | "submit"; disabled?: boolean };
export function SButton({ href, onClick, children, variant = "solid", size = "md", className, type = "button", disabled }: BtnProps) {
  const cls = cn("inline-flex items-center justify-center gap-2 rounded-full font-medium transition-[background-color,color,transform,box-shadow] duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--s-accent)]",
    size === "lg" ? "h-12 px-6 text-[15px]" : "h-10 px-5 text-sm",
    variant === "solid" && "bg-[var(--s-ink)] text-[#fffdf8] hover:bg-black",
    variant === "accent" && "bg-[var(--s-accent)] text-white hover:brightness-110",
    variant === "ghost" && "border border-[var(--s-line)] bg-transparent text-[var(--s-ink)] hover:border-[var(--s-ink)]",
    variant === "light" && "bg-[#fffdf8] text-[var(--s-ink)] hover:bg-white", className);
  if (href) return <Link href={href} className={cls}>{children}</Link>;
  return <button type={type} onClick={onClick} disabled={disabled} className={cls}>{children}</button>;
}
export function ArrowLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="group inline-flex items-center gap-1.5 text-sm font-medium text-[var(--s-ink)] underline decoration-[var(--s-line)] underline-offset-4 hover:decoration-[var(--s-ink)]">{children}<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></Link>;
}
export const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
export const rpShort = (n: number) => (n >= 1_000_000 ? `Rp${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt` : `Rp${Math.round(n / 1000)} rb`);
export const field = "h-12 w-full rounded-xl border border-[var(--s-line)] bg-[var(--s-card)] px-4 text-[15px] text-[var(--s-ink)] outline-none placeholder:text-[#a39a8d] focus:border-[var(--s-ink)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--s-accent)_25%,transparent)]";

export function NotFound() {
  return <Container className="py-32 text-center"><h1 className="font-display text-4xl">Halaman tidak ditemukan</h1><p className="mt-3 text-[var(--s-muted)]">Tautan mungkin salah atau sudah tidak berlaku.</p><SButton href="/site" className="mt-6">Kembali ke beranda</SButton></Container>;
}

/** Memunculkan elemen (fade + naik, opsional zoom foto) saat masuk layar. */
export function Reveal({ children, className, delay = 0, zoom, as: Tag = "div" }: { children: React.ReactNode; className?: string; delay?: number; zoom?: boolean; as?: "div" | "section" | "li" | "article" }) {
  const ref = React.useRef<HTMLElement>(null);
  const [inView, setIn] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current; if (!el) return;
    if (typeof IntersectionObserver === "undefined") { setIn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setIn(true); io.disconnect(); } }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    io.observe(el); return () => io.disconnect();
  }, []);
  return <Tag ref={ref as never} className={cn("rv", zoom && "rv-zoom", inView && "in", className)} style={{ ["--d" as string]: `${delay}ms` }}>{children}</Tag>;
}

/** Label diskon kecil. */
export function DiscountBadge({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full bg-[#d9442b] px-2.5 py-1 text-xs font-semibold text-white", className)}>{children}</span>;
}
