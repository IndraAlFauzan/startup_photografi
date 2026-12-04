"use client";
/** Kalender sesi: hari (timeline per grup), minggu (grid grup × hari), bulan (jumlah per tanggal). Jam selalu waktu lokal lokasi. */
import * as React from "react";
import type { Booking } from "@/domain/types";
import { TZ_LABEL } from "@/domain/types";
import { useDB } from "@/data/store";
import { acceptedPhotographer, bookingConflicts } from "@/domain/rules";
import { openBooking } from "./booking-drawer";
import { timeLabel, ymdIn } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Tooltip } from "@/components/ui/tooltip";

export type Group = { id: string; label: string; sub?: string; rows: Booking[] };
const H0 = 6, H1 = 20;
const localHour = (iso: string, tz: string) => { const [h, m] = timeLabel(iso, tz).split(".").map(Number) as [number, number]; return h + m / 60; };

function blockTone(b: Booking, unassigned: boolean, conflict: boolean) {
  if (b.exception) return "bg-neutral-bg text-ink-subtle line-through";
  if (conflict) return "bg-danger-bg text-danger-fg ring-1 ring-danger-fg/40";
  if (unassigned) return "bg-warning-bg text-warning-fg ring-1 ring-warning-fg/30";
  if (b.status === "scheduled") return "bg-info-bg text-info-fg";
  return "bg-success-bg text-success-fg";
}

const HOUR_PX = 136; // lebar 1 jam: sesi 30 menit tetap muat jam + nama
const ROW_H = 44;

/** Nama pendek agar terbaca di blok sempit: "Salsa Wanggai" → "Salsa W." */
const shortName = (n: string) => { const p = n.split(" "); return p.length > 1 ? `${p[0]} ${p[p.length - 1]![0]}.` : n; };

export function DayTimeline({ groups }: { groups: Group[] }) {
  const { db, ix } = useDB();
  // Rentang jam dihitung dari data agar tidak ada kolom kosong berlebih.
  const tzOf = (b: Booking) => ix.region.get(ix.loc.get(b.locationId)!.regionId)!.tz;
  const all = groups.flatMap((g) => g.rows);
  const h0 = all.length ? Math.max(5, Math.min(H0, ...all.map((b) => Math.floor(localHour(b.start, tzOf(b)))))) : H0;
  const h1 = all.length ? Math.min(24, Math.max(h0 + 6, ...all.map((b) => Math.ceil(localHour(b.end, tzOf(b)) || 24)))) : H1;
  const hours = Array.from({ length: h1 - h0 }, (_, i) => h0 + i);
  const width = (h1 - h0) * HOUR_PX;
  const x = (h: number) => (Math.min(h1, Math.max(h0, h)) - h0) * HOUR_PX;
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <div style={{ width: 260 + width }}>
        <div className="sticky top-0 z-20 flex border-b border-line bg-sunken text-2xs text-ink-muted">
          <div className="sticky left-0 z-10 w-[260px] shrink-0 border-r border-line bg-sunken px-4 py-2 font-medium">Lokasi · jam lokal</div>
          <div className="relative h-8" style={{ width }}>{hours.map((h) => <span key={h} className="tabular absolute top-2 -translate-x-1/2 first:translate-x-0" style={{ left: x(h) + (h === h0 ? 4 : 0) }}>{String(h).padStart(2, "0")}.00</span>)}</div>
        </div>
        {groups.length === 0 ? <p className="px-4 py-10 text-center text-sm text-ink-muted">Tidak ada sesi pada tanggal ini.</p> : groups.map((g, gi) => {
          // Susun lajur agar sesi paralel tidak saling menutupi.
          const lanes: number[] = [];
          const placed = g.rows.slice().sort((a, b) => a.start.localeCompare(b.start)).map((b) => {
            const tz = tzOf(b);
            const s = localHour(b.start, tz), e = Math.max(s + 0.25, localHour(b.end, tz) || 24);
            let lane = lanes.findIndex((end) => end <= s); if (lane < 0) { lane = lanes.length; lanes.push(e); } else lanes[lane] = e;
            return { b, s, e, lane, tz };
          });
          const live = g.rows.filter((b) => !b.exception).length;
          const un = g.rows.filter((b) => !b.exception && b.status === "scheduled" && !acceptedPhotographer(ix, b.id)).length;
          const loc = ix.loc.get(g.id);
          const h = Math.max(1, lanes.length) * (ROW_H + 4) + 8;
          const zebra = gi % 2 === 1 ? "bg-[color-mix(in_srgb,var(--sunken)_45%,var(--surface))]" : "bg-surface";
          return (
            <div key={g.id} className={cn("flex border-b border-line last:border-b-0", zebra)}>
              <div className={cn("sticky left-0 z-10 w-[260px] shrink-0 border-r border-line px-4 py-2.5", zebra)}>
                <div className="truncate text-sm font-medium" title={g.label}>{g.label}</div>
                <div className="truncate text-xs text-ink-muted">{g.sub}</div>
                <div className="mt-1 flex flex-wrap gap-x-2 text-xs">
                  <span className="tabular text-ink">{live} sesi</span>
                  {loc ? <span className="text-ink-muted">maks. {loc.capacityPerSlot} paralel</span> : null}
                  {un ? <span className="font-medium text-warning-fg">{un} tanpa fotografer</span> : null}
                </div>
              </div>
              <div className="relative shrink-0" style={{ width, height: h }}>
                {hours.map((hh) => <span key={hh} className="absolute inset-y-0 w-px bg-line" style={{ left: x(hh) }} />)}
                {hours.map((hh) => <span key={hh + "h"} className="absolute inset-y-0 w-px bg-line/50 [background-image:linear-gradient(var(--line)_50%,transparent_50%)] [background-size:1px_4px] bg-transparent" style={{ left: x(hh + 0.5) }} />)}
                {placed.map(({ b, s, e, lane, tz }) => {
                  const un1 = !b.exception && b.status === "scheduled" && !acceptedPhotographer(ix, b.id);
                  const cf = !b.exception && b.status === "scheduled" && bookingConflicts(db, ix, b).some((c) => c.kind === "overlap");
                  const ph = acceptedPhotographer(ix, b.id);
                  const name = ix.customer.get(b.customerId)!.name;
                  const w = Math.max(56, x(e) - x(s) - 3);
                  const status = b.exception ? (b.exception === "cancelled" ? "Dibatalkan" : "Tidak hadir") : cf ? "Bentrok jadwal fotografer" : un1 ? "Belum ada fotografer" : b.status === "scheduled" ? "Terjadwal" : "Berjalan / selesai";
                  return (
                    <Tooltip key={b.id} side="top" content={
                      <span className="flex flex-col gap-0.5 py-0.5 text-left font-normal">
                        <span className="font-semibold">{name} · {b.id}</span>
                        <span className="tabular">{timeLabel(b.start, tz)}–{timeLabel(b.end, tz)} {TZ_LABEL[tz as keyof typeof TZ_LABEL]} · {b.durationMin} menit</span>
                        <span>{ix.pkg.get(b.packageId)!.name}</span>
                        <span>Fotografer: {ph ? ix.fl.get(ph.freelancerId)!.name : "belum ada"}</span>
                        <span>Status: {status}</span>
                      </span>
                    }>
                      <button type="button" onClick={() => openBooking(b.id)} aria-label={`${b.id}, ${name}, ${timeLabel(b.start, tz)} sampai ${timeLabel(b.end, tz)}, ${status}`}
                        className={cn("absolute flex flex-col justify-center overflow-hidden rounded-md px-2 text-left leading-tight outline-none transition-[filter] duration-instant hover:brightness-95 focus-visible:ring-2 focus-visible:ring-accent", blockTone(b, un1, cf))}
                        style={{ left: x(s) + 1.5, width: w, height: ROW_H, top: 6 + lane * (ROW_H + 4) }}>
                        <span className="tabular truncate text-2xs font-semibold">{timeLabel(b.start, tz)}{w > 110 ? `–${timeLabel(b.end, tz)}` : ""}</span>
                        <span className="truncate text-xs">{w > 150 ? name : shortName(name)}</span>
                      </button>
                    </Tooltip>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function WeekGrid({ groups, days, tz = "Asia/Jakarta", onDay }: { groups: Group[]; days: number[]; tz?: string; onDay: (ms: number) => void }) {
  const { ix } = useDB();
  return (
    <div className="overflow-x-auto rounded-lg border border-line">
      <table className="w-full min-w-[960px] border-separate border-spacing-0 text-sm">
        <thead><tr><th className="sticky left-0 z-10 h-9 border-b border-line bg-sunken px-4 text-left text-xs font-medium text-ink-muted">Grup</th>
          {days.map((d) => <th key={d} className="h-9 border-b border-l border-line bg-sunken px-2 text-left text-xs font-medium text-ink-muted"><button type="button" className="hover:text-ink hover:underline" onClick={() => onDay(d)}>{new Intl.DateTimeFormat("id-ID", { timeZone: tz, weekday: "short", day: "numeric", month: "short" }).format(d)}</button></th>)}</tr></thead>
        <tbody>
          {groups.map((g, gi) => (
            <tr key={g.id} className={gi % 2 === 1 ? "[&>td]:bg-[color-mix(in_srgb,var(--sunken)_45%,var(--surface))]" : ""}>
              <td className="sticky left-0 z-[1] max-w-[220px] border-b border-line bg-surface px-4 py-2 align-top"><div className="truncate font-medium">{g.label}</div><div className="truncate text-xs text-ink-muted">{g.sub}</div></td>
              {days.map((d) => {
                const list = g.rows.filter((b) => { const z = ix.region.get(ix.loc.get(b.locationId)!.regionId)!.tz; return ymdIn(b.start, z) === ymdIn(d, tz); });
                const un = list.filter((b) => !b.exception && b.status === "scheduled" && !acceptedPhotographer(ix, b.id)).length;
                return (
                  <td key={d} className="border-b border-l border-line px-2 py-1.5 align-top">
                    {list.length ? <button type="button" onClick={() => onDay(d)} className="w-full rounded-sm px-1 py-0.5 text-left hover:bg-sunken"><span className="tabular block font-medium">{list.length} sesi</span>{un ? <span className="block text-2xs font-medium text-danger-fg">{un} tanpa fotografer</span> : <span className="block text-2xs text-ink-subtle">lengkap</span>}</button> : <span className="text-ink-subtle">·</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MonthGrid({ month, rows, onDay }: { month: Date; rows: Booking[]; onDay: (ms: number) => void }) {
  const { ix } = useDB();
  const y = month.getUTCFullYear(), m = month.getUTCMonth();
  const first = Date.UTC(y, m, 1), days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const lead = (new Date(first).getUTCDay() + 6) % 7;
  const by = new Map<string, Booking[]>();
  rows.forEach((b) => { const z = ix.region.get(ix.loc.get(b.locationId)!.regionId)!.tz; const k = ymdIn(b.start, z); by.set(k, [...(by.get(k) ?? []), b]); });
  const max = Math.max(1, ...Array.from(by.values()).map((l) => l.length));
  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <div className="grid grid-cols-7 border-b border-line bg-sunken text-xs font-medium text-ink-muted">{["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => <div key={d} className="px-3 py-2">{d}</div>)}</div>
      <div className="grid grid-cols-7">
        {Array.from({ length: lead }, (_, i) => <div key={"l" + i} className="min-h-[88px] border-b border-r border-line bg-sunken/40" />)}
        {Array.from({ length: days }, (_, i) => {
          const ms = first + i * 86_400_000 + 5 * 3600_000; const key = new Date(first + i * 86_400_000).toISOString().slice(0, 10); const list = by.get(key) ?? [];
          const un = list.filter((b) => !b.exception && b.status === "scheduled" && !acceptedPhotographer(ix, b.id)).length;
          return (
            <button key={key} type="button" onClick={() => onDay(ms)} className="flex min-h-[88px] flex-col gap-1 border-b border-r border-line p-2 text-left hover:bg-sunken">
              <span className="text-xs font-medium">{i + 1}</span>
              {list.length ? <span className="tabular text-sm font-semibold">{list.length} <span className="text-xs font-normal text-ink-muted">sesi</span></span> : null}
              {list.length ? <span className="h-1 w-full overflow-hidden rounded-full bg-sunken"><span className="block h-full bg-accent" style={{ width: `${(list.length / max) * 100}%` }} /></span> : null}
              {un ? <span className="text-2xs font-medium text-danger-fg">{un} tanpa fotografer</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
      {[["bg-info-bg", "Terjadwal"], ["bg-success-bg", "Sedang/sudah berjalan"], ["bg-warning-bg ring-1 ring-warning-fg/30", "Belum ada fotografer"], ["bg-danger-bg ring-1 ring-danger-fg/40", "Bentrok"], ["bg-neutral-bg", "Batal/tidak hadir"]].map(([c, l]) => <span key={l} className="flex items-center gap-1.5"><span className={cn("size-3 rounded-xs", c)} />{l}</span>)}
    </div>
  );
}
