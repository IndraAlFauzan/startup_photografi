"use client";
import * as React from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { ALL_NAV } from "@/lib/nav";
import { cn } from "@/lib/utils";

export function Page({ children, className, wide = true }: { children: React.ReactNode; className?: string; wide?: boolean }) {
  return <main className={cn("mx-auto flex w-full flex-col gap-6 px-4 pb-24 pt-6 md:px-6 md:pb-12", wide ? "max-w-[1480px]" : "max-w-content", className)}>{children}</main>;
}

export function PageHeader({ title, description, actions, children }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode }) {
  const pathname = usePathname();
  const nav = ALL_NAV.find((n) => (n.href === "/" ? pathname === "/" : pathname.startsWith(n.href)));
  return (
    <div className="flex flex-col gap-4">
      {nav ? <nav aria-label="Breadcrumb" className="-mb-2 text-xs text-ink-subtle"><ol className="flex items-center gap-1"><li>{nav.group}</li><li aria-hidden>/</li><li><Link href={nav.href} aria-current="page" className="hover:text-ink">{nav.label}</Link></li></ol></nav> : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold">{title}</h1>
          {description ? <p className="mt-0.5 max-w-3xl text-sm text-ink-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </div>
  );
}

/** Ringkasan angka. Item dengan href bisa diklik dan membuka daftar yang sudah terfilter. */
export function StatStrip({ items }: { items: { label: string; value: React.ReactNode; note?: React.ReactNode; href?: string; onClick?: () => void; tone?: "danger" | "warning" }[] }) {
  return (
    <section aria-label="Ringkasan" className={cn("grid grid-cols-2 overflow-hidden rounded-lg border border-line bg-surface", items.length >= 4 ? "lg:grid-cols-4" : items.length === 3 ? "lg:grid-cols-3" : "")}>
      {items.map((s, i) => {
        const body = (
          <>
            <span className="text-xs font-medium text-ink-muted">{s.label}</span>
            <span className={cn("tabular text-2xl font-semibold", s.tone === "danger" && "text-danger-fg", s.tone === "warning" && "text-warning-fg")}>{s.value}</span>
            {s.note ? <span className="text-xs text-ink-muted">{s.note}</span> : null}
          </>
        );
        const cls = cn("flex flex-col gap-1 px-5 py-4 text-left border-line", i % 2 === 1 && "border-l", i >= 2 && "border-t lg:border-t-0", i > 0 && items.length >= 3 && "lg:border-l", (s.href || s.onClick) && "transition-colors duration-instant hover:bg-sunken focus-visible:bg-sunken outline-none");
        if (s.href) return <Link key={s.label} href={s.href} className={cls}>{body}</Link>;
        if (s.onClick) return <button key={s.label} type="button" onClick={s.onClick} className={cls}>{body}</button>;
        return <div key={s.label} className={cls}>{body}</div>;
      })}
    </section>
  );
}

export function Toolbar({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex flex-wrap items-center gap-2", className)}>{children}</div>;
}

export function SearchInput({ value, onChange, placeholder = "Cari…", className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <label className={cn("relative flex h-control-md min-w-[220px] items-center rounded-md border border-line-strong bg-surface shadow-button focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--accent-soft)]", className)}>
      <Search className="pointer-events-none absolute left-2.5 size-3.5 text-ink-subtle" aria-hidden />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="h-full w-full bg-transparent pl-8 pr-7 text-sm outline-none placeholder:text-ink-subtle" />
      {value ? <button type="button" aria-label="Hapus pencarian" onClick={() => onChange("")} className="absolute right-1.5 grid size-5 place-items-center rounded-xs text-ink-subtle hover:bg-sunken hover:text-ink"><X className="size-3" /></button> : null}
    </label>
  );
}

export function Section({ title, description, actions, children, className }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("flex flex-col gap-3", className)}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          {description ? <p className="text-xs text-ink-muted">{description}</p> : null}
        </div>
        {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

/** Bar sederhana untuk laporan; tetap terbaca tanpa warna (ada angka). */
export function BarList({ items, format = (n) => n.toLocaleString("id-ID"), max }: { items: { label: React.ReactNode; value: number; sub?: React.ReactNode; href?: string }[]; format?: (n: number) => string; max?: number }) {
  const m = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((it, i) => {
        const row = (
          <>
            <div className="flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 truncate">{it.label}</span><span className="tabular shrink-0 font-medium">{format(it.value)}</span></div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sunken"><div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(1.5, (it.value / m) * 100)}%` }} /></div>
            {it.sub ? <div className="mt-0.5 text-xs text-ink-muted">{it.sub}</div> : null}
          </>
        );
        return <li key={i}>{it.href ? <Link href={it.href} className="block rounded-sm hover:bg-sunken">{row}</Link> : row}</li>;
      })}
    </ul>
  );
}
