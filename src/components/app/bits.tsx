"use client";
import * as React from "react";
import Link from "next/link";
import { StatusBadge, StatusOf } from "@/components/ui/status-badge";
import type { Booking } from "@/domain/types";
import { TZ_LABEL } from "@/domain/types";
import { exceptionMeta, workMeta, paymentMeta } from "@/lib/status";
import { getIndex } from "@/data/store";
import { dayLabel, sessionRange } from "@/lib/format";
import { openBooking } from "./booking-drawer";
import { cn } from "@/lib/utils";
import { FlaskConical } from "lucide-react";

/** Booking ID yang bisa diklik untuk membuka panel detail. */
export function BookingRef({ id, className }: { id: string; className?: string }) {
  return (
    <button type="button" onClick={(e) => { e.stopPropagation(); openBooking(id); }}
      className={cn("rounded-xs font-mono text-xs font-medium text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink", className)}>
      {id}
    </button>
  );
}

export function WorkStatus({ b }: { b: Booking }) {
  if (b.exception) return <StatusOf meta={exceptionMeta[b.exception]} />;
  return <StatusOf meta={workMeta[b.status]} />;
}
export function PayStatus({ b }: { b: Booking }) { return <StatusOf meta={paymentMeta[b.payment]} />; }

/** Jadwal sesi dalam waktu lokal lokasi (WIB/WITA/WIT). */
export function SessionTime({ b, showDate = true }: { b: Booking; showDate?: boolean }) {
  const ix = getIndex();
  const tz = ix.region.get(ix.loc.get(b.locationId)!.regionId)!.tz;
  return (
    <span className="tabular">
      {showDate ? <span className="mr-1.5">{dayLabel(b.start, tz)}</span> : null}
      <span className="text-ink-muted">{sessionRange(b.start, b.end, tz)}</span>
    </span>
  );
}

export function LocationCell({ locationId, sub = true, address }: { locationId: string; sub?: boolean; address?: string }) {
  const ix = getIndex();
  const l = ix.loc.get(locationId)!;
  const r = ix.region.get(l.regionId)!;
  return (
    <span className="block min-w-0 max-w-[240px]">
      <span className="block truncate" title={address}>{address ?? l.name}</span>
      {sub ? <span className="block truncate text-xs text-ink-muted">{address ? "Lokasi pelanggan · " : ""}{r.city} · {TZ_LABEL[r.tz]}</span> : null}
    </span>
  );
}

export function SimTag({ className }: { className?: string }) {
  return <span className={cn("inline-flex h-5 items-center gap-1 rounded-sm bg-warning-bg px-1.5 text-2xs font-medium text-warning-fg", className)}><FlaskConical className="size-3" aria-hidden />Simulasi</span>;
}

export function Tag({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex h-5 items-center rounded-sm border border-line px-1.5 text-2xs font-medium text-ink-muted">{children}</span>;
}

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="font-medium text-accent hover:underline">{children}</Link>;
}

export { StatusBadge };
