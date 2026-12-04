"use client";
/** Komponen kecil portal freelancer (dibangun di atas library Rana yang sama dengan admin). */
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ChevronRight, Clock, MapPin } from "lucide-react";
import { StatusOf, StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { Assignment, Booking } from "@/domain/types";
import { TZ_LABEL } from "@/domain/types";
import { getIndex, now } from "@/data/store";
import { flRespond } from "@/data/actions";
import { exceptionMeta, workMeta } from "@/lib/status";
import { dayLabel, rupiah, timeLabel, relative } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section className={cn("rounded-xl border border-line bg-surface", className)}>{children}</section>;
}
export function CardHead({ title, action, sub }: { title: React.ReactNode; action?: React.ReactNode; sub?: React.ReactNode }) {
  return <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2 px-4 pb-2 pt-4"><div className="min-w-[12rem] flex-1"><h2 className="text-base font-semibold">{title}</h2>{sub ? <p className="text-xs text-ink-muted">{sub}</p> : null}</div>{action}</div>;
}
export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-4 pb-5 pt-2 text-sm text-ink-muted">{children}</p>;
}
export function PageTitle({ title, sub }: { title: string; sub?: React.ReactNode }) {
  return <div className="mb-4"><h1 className="text-xl font-semibold">{title}</h1>{sub ? <p className="mt-0.5 text-sm text-ink-muted">{sub}</p> : null}</div>;
}

export const tzOf = (b: Booking) => { const ix = getIndex(); return ix.region.get(ix.loc.get(b.locationId)!.regionId)!.tz; };
export function When({ b, className }: { b: Booking; className?: string }) {
  const tz = tzOf(b);
  return <span className={cn("tabular", className)}>{dayLabel(b.start, tz)} · {timeLabel(b.start, tz)}–{timeLabel(b.end, tz)} {TZ_LABEL[tz]}</span>;
}
export function JobStatus({ b }: { b: Booking }) {
  return b.exception ? <StatusOf meta={exceptionMeta[b.exception]} /> : <StatusOf meta={workMeta[b.status]} />;
}

/** Kartu pekerjaan yang membuka halaman detail. */
export function JobCard({ b, role, note }: { b: Booking; role?: string; note?: React.ReactNode }) {
  const ix = getIndex();
  const l = ix.loc.get(b.locationId)!;
  return (
    <Link href={`/portal/pekerjaan/${b.id}`} className="flex items-center gap-3 border-t border-line px-4 py-3 first:border-t-0 hover:bg-sunken focus-visible:bg-sunken">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2"><span className="truncate text-sm font-medium">{ix.pkg.get(b.packageId)!.name}</span>{role ? <StatusBadge tone="neutral">{role}</StatusBadge> : null}</div>
        <div className="mt-0.5 flex items-center gap-1 text-xs text-ink-muted"><Clock className="size-3 shrink-0" /><When b={b} /></div>
        <div className="flex items-center gap-1 truncate text-xs text-ink-muted"><MapPin className="size-3 shrink-0" /><span className="truncate">{b.customAddress ?? l.name}, {ix.region.get(l.regionId)!.city}</span></div>
        {note ? <div className="mt-1 text-xs">{note}</div> : null}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1"><JobStatus b={b} /><ChevronRight className="size-4 text-ink-subtle" /></div>
    </Link>
  );
}

/** Kartu penawaran: detail pekerjaan tanpa identitas pelanggan sampai diterima. */
export function OfferCard({ a, fid }: { a: Assignment; fid: string }) {
  const ix = getIndex();
  const b = ix.booking.get(a.bookingId)!;
  const l = ix.loc.get(b.locationId)!;
  const pkg = ix.pkg.get(b.packageId)!;
  const [decline, setDecline] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const t = now();
  const urgent = Date.parse(a.respondBy) - t < 6 * 3600_000;
  return (
    <div className="flex flex-col gap-3 border-t border-line px-4 py-4 first:border-t-0">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{pkg.name}</div>
          <div className="mt-0.5 flex items-start gap-1 text-xs text-ink-muted"><Clock className="mt-0.5 size-3 shrink-0" /><span><When b={b} /> · {b.durationMin} menit</span></div>
          <div className="flex items-start gap-1 text-xs text-ink-muted"><MapPin className="mt-0.5 size-3 shrink-0" /><span>{b.customAddress ?? l.name}, {ix.region.get(l.regionId)!.city}</span></div>
          <div className="mt-1 text-xs text-ink-muted">{pkg.photos} file · {pkg.edited} foto edit · editing {pkg.etaDays} hari</div>
        </div>
        <div className="flex items-baseline gap-2 sm:block sm:text-right"><div className="tabular text-md font-semibold">{rupiah(a.fee)}</div><div className="text-2xs text-ink-muted">honor{ix.fl.get(fid)?.canEdit ? " (termasuk editing)" : ""}</div></div>
      </div>
      <div className={cn("text-xs", urgent ? "font-medium text-danger-fg" : "text-ink-muted")}>Balas sebelum {timeLabel(a.respondBy, "Asia/Jakarta")} WIB, {dayLabel(a.respondBy, "Asia/Jakarta")} ({relative(a.respondBy, t)})</div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" className="flex-1" onClick={() => { const r = flRespond(fid, a.id, true); r.ok ? toast.success(r.message) : toast.error(r.message); }}>Terima pekerjaan</Button>
        <Button className="flex-1" onClick={() => setDecline(true)}>Tolak</Button>
        <Button variant="ghost" asChild><Link href={`/portal/pekerjaan/${b.id}`}>Detail</Link></Button>
      </div>
      <Dialog open={decline} onOpenChange={setDecline}>
        <DialogContent title="Tolak penawaran?" description="Admin akan langsung mencari fotografer pengganti." footer={<><Button variant="ghost" onClick={() => setDecline(false)}>Batal</Button><Button variant="danger" disabled={!reason.trim()} onClick={() => { const r = flRespond(fid, a.id, false, reason); if (r.ok) { toast.success(r.message); setDecline(false); } else toast.error(r.message); }}>Tolak penawaran</Button></>}>
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-1">{["Sudah ada jadwal lain", "Sakit", "Lokasi terlalu jauh", "Peralatan tidak tersedia"].map((x) => <button key={x} type="button" onClick={() => setReason(x)} className={cn("rounded-md border px-2 py-1 text-xs", reason === x ? "border-accent bg-accent-soft" : "border-line hover:border-line-strong")}>{x}</button>)}</div>
            <Textarea aria-label="Alasan menolak" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Alasan menolak" />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function Stat({ label, value, href, tone }: { label: string; value: React.ReactNode; href: string; tone?: "danger" | "warning" }) {
  return (
    <Link href={href} className="flex flex-col gap-0.5 rounded-xl border border-line bg-surface px-4 py-3 hover:border-line-strong">
      <span className="text-xs text-ink-muted">{label}</span>
      <span className={cn("tabular text-xl font-semibold", tone === "danger" && "text-danger-fg", tone === "warning" && "text-warning-fg")}>{value}</span>
    </Link>
  );
}
