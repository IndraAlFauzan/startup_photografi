import * as React from "react";
import { cn, initials } from "@/lib/utils";

const avatarTone = {
  accent: "bg-accent-soft text-accent",
  refund: "bg-refund-bg text-refund-fg",
  info: "bg-info-bg text-info-fg",
  warning: "bg-warning-bg text-warning-fg",
  success: "bg-success-bg text-success-fg",
  neutral: "bg-neutral-bg text-neutral-fg",
} as const;

export function Avatar({ name, tone = "accent", size = 18, className }: { name: string; tone?: keyof typeof avatarTone; size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.42)) }}
      className={cn("inline-grid shrink-0 place-items-center rounded-full font-semibold leading-none", avatarTone[tone], className)}
    >
      {initials(name)}
    </span>
  );
}

export function Person({ name, tone, sub }: { name: string; tone?: keyof typeof avatarTone; sub?: React.ReactNode }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <Avatar name={name} tone={tone} size={sub ? 24 : 18} />
      <span className="min-w-0">
        <span className="block truncate font-medium">{name}</span>
        {sub ? <span className="block truncate text-xs text-ink-muted">{sub}</span> : null}
      </span>
    </span>
  );
}

export function Mono({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("font-mono text-xs font-medium tracking-normal", className)}>{children}</span>;
}

/** Panel = kontainer ber-border; padding inset-panel (16px). */
export function Panel({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-lg border border-line bg-surface", className)} {...props} />;
}

export function SectionHeader({ title, children, count }: { title: React.ReactNode; children?: React.ReactNode; count?: number }) {
  return (
    <div className="flex min-h-control-sm items-center justify-between gap-2">
      <h2 className="text-base font-semibold">
        {title}
        {count !== undefined ? <span className="tabular ml-2 text-xs font-normal text-ink-subtle">{count}</span> : null}
      </h2>
      {children ? <div className="flex items-center gap-2">{children}</div> : null}
    </div>
  );
}

/** Daftar properti label–nilai (drawer, detail). */
export function Props({ items }: { items: [React.ReactNode, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[112px_1fr] items-center gap-x-4 gap-y-3 text-sm">
      {items.map(([k, v], i) => (
        <React.Fragment key={i}>
          <dt className="text-ink-muted">{k}</dt>
          <dd className="flex min-h-5 flex-wrap items-center gap-1.5">{v}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}

export function Summary({ items, className }: { items: [React.ReactNode, React.ReactNode][]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-md bg-sunken px-4 py-3 text-sm", className)}>
      {items.map(([k, v], i) => (
        <React.Fragment key={i}>
          <dt className="text-ink-muted">{k}</dt>
          <dd className="tabular text-right font-medium">{v}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1 px-4 py-10 text-center">
      <div className="text-sm font-medium">{title}</div>
      {children ? <div className="max-w-sm text-sm text-ink-muted">{children}</div> : null}
    </div>
  );
}
