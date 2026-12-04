"use client";
import * as React from "react";
import { Page, PageHeader, Toolbar, SearchInput } from "@/components/app/page";
import { GeoFilterBar, useGeoFilter } from "@/components/app/filters";
import { DayTimeline, Legend, MonthGrid, WeekGrid, type Group } from "@/components/app/calendar";
import { DateNav, dayMs } from "@/components/app/date-nav";
import { BookingTable } from "@/components/app/booking-table";
import { ViewChips } from "@/components/app/views";
import { Combobox } from "@/components/ui/combobox";
import { Tabs, TabList } from "@/components/ui/tabs";
import { Callout } from "@/components/ui/callout";
import { useDerived, useNow } from "@/data/store";
import { useQuery, useQueryText } from "@/lib/query";
import { acceptedPhotographer, bookingConflicts } from "@/domain/rules";
import { TZ_LABEL } from "@/domain/types";
import type { Booking } from "@/domain/types";
import { ymdIn } from "@/lib/format";

type View = "all" | "unassigned" | "conflict" | "offered";
type GroupBy = "location" | "city" | "freelancer" | "event";

export default function SessionManagement() {
  const t = useNow();
  const q = useQuery();
  const view = q.get("view", "all") as View;
  const mode = q.get("mode", "table");
  const range = q.get("range", "week");
  const groupBy = q.get("group", "location") as GroupBy;
  const date = q.get("date", ymdIn(t, "Asia/Jakarta"));
  const [text, setText] = useQueryText("q");
  const geo = useGeoFilter();

  const d = useDerived((db, ix) => {
    const start = dayMs(date) - 12 * 3600_000;
    const from = mode === "table" ? (q.get("date") ? start : t - 2 * 3600_000) : range === "day" ? start : range === "week" ? start - ((new Date(dayMs(date)).getUTCDay() + 6) % 7) * 86_400_000 : Date.UTC(new Date(dayMs(date)).getUTCFullYear(), new Date(dayMs(date)).getUTCMonth(), 1) - 7 * 3600_000;
    const to = mode === "table" ? from + 30 * 86_400_000 : range === "day" ? from + 86_400_000 : range === "week" ? from + 7 * 86_400_000 : from + 31 * 86_400_000;
    const sl = (q.get("q") || "").toLowerCase();
    const scoped = db.bookings.filter((b) => { const s = Date.parse(b.start); return s >= from && s < to && geo.match(b, ix) && (!sl || b.id.toLowerCase().includes(sl) || ix.customer.get(b.customerId)!.name.toLowerCase().includes(sl)); });
    const isUn = (b: Booking) => !b.exception && b.status === "scheduled" && !acceptedPhotographer(ix, b.id);
    const isCf = (b: Booking) => !b.exception && b.status === "scheduled" && bookingConflicts(db, ix, b).length > 0;
    const isOff = (b: Booking) => (ix.assignmentsByBooking.get(b.id) ?? []).some((a) => a.status === "offered");
    const counts = { all: scoped.filter((b) => !b.exception).length, unassigned: scoped.filter(isUn).length, conflict: scoped.filter(isCf).length, offered: scoped.filter(isOff).length };
    const rows = scoped.filter((b) => (view === "all" ? !b.exception : view === "unassigned" ? isUn(b) : view === "conflict" ? isCf(b) : isOff(b)));
    const g = new Map<string, Group>();
    const add = (id: string, label: string, sub: string, b: Booking) => { const x = g.get(id) ?? { id, label, sub, rows: [] }; x.rows.push(b); g.set(id, x); };
    rows.forEach((b) => {
      const l = ix.loc.get(b.locationId)!, r = ix.region.get(l.regionId)!;
      if (groupBy === "location") add(l.id, l.name, `${r.city} · ${TZ_LABEL[r.tz]}`, b);
      else if (groupBy === "city") add(r.id, r.city, `${r.province} · ${TZ_LABEL[r.tz]}`, b);
      else if (groupBy === "event") { const e = b.eventId ? ix.event.get(b.eventId) : undefined; add(e?.id ?? "-", e?.name ?? "Tanpa event", e ? ix.loc.get(e.locationId)!.name : "Booking reguler", b); }
      else { const ps = (ix.assignmentsByBooking.get(b.id) ?? []).filter((a) => a.role === "photographer" && (a.status === "accepted" || a.status === "offered")); if (!ps.length) add("-", "Belum ada fotografer", "Perlu ditugaskan", b); ps.forEach((a) => { const f = ix.fl.get(a.freelancerId)!; add(f.id, f.name, ix.region.get(f.regionId)!.city, b); }); }
    });
    const groups = Array.from(g.values()).sort((a, b) => (a.id === "-" ? -1 : b.id === "-" ? 1 : b.rows.length - a.rows.length));
    return { rows, groups, counts, from };
  }, [view, mode, range, groupBy, date, q.get("q"), geo.match, Math.floor(t / 60000)]);

  const weekDays = Array.from({ length: 7 }, (_, i) => d.from + 12 * 3600_000 + i * 86_400_000);
  return (
    <Page>
      <PageHeader title="Session Management" description="Kelola sesi lintas lokasi, kota, freelancer, dan event. Konflik dihitung dengan jeda minimum dan waktu perjalanan dari Aturan Penugasan.">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs value={mode} onValueChange={(v) => q.set({ mode: v === "table" ? null : v })}><TabList items={[{ value: "table", label: "Tabel" }, { value: "calendar", label: "Kalender" }]} /></Tabs>
          <ViewChips value={view} onChange={(v) => q.set({ view: v === "all" ? null : v })} views={[{ id: "all", label: "Semua sesi", count: d.counts.all }, { id: "unassigned", label: "Belum ada fotografer", count: d.counts.unassigned, tone: "danger" }, { id: "conflict", label: "Konflik", count: d.counts.conflict, tone: "danger" }, { id: "offered", label: "Menunggu respons freelancer", count: d.counts.offered, tone: "warning" }]} />
        </div>
        <Toolbar>
          {mode === "calendar" ? <Tabs value={range} onValueChange={(v) => q.set({ range: v })}><TabList items={[{ value: "day", label: "Hari" }, { value: "week", label: "Minggu" }, { value: "month", label: "Bulan" }]} /></Tabs> : null}
          <DateNav value={date} onChange={(v) => q.set({ date: v })} now={t} step={mode === "calendar" && range === "week" ? 7 : mode === "calendar" && range === "month" ? 30 : 1} />
          {mode === "calendar" ? <Combobox value={groupBy} onChange={(v) => q.set({ group: v })} aria-label="Kelompokkan" className="w-[200px]" options={[{ value: "location", label: "Per lokasi" }, { value: "city", label: "Per kota" }, { value: "freelancer", label: "Per freelancer" }, { value: "event", label: "Per event" }]} /> : <SearchInput value={text} onChange={setText} placeholder="Cari ID atau pelanggan" />}
          <GeoFilterBar />
        </Toolbar>
      </PageHeader>
      {mode === "table" ? (
        <>
          <p className="-mt-3 text-xs text-ink-muted">Menampilkan 30 hari mulai {q.get("date") ? date : "sekarang"} ({d.rows.length} sesi).</p>
          {view === "conflict" && d.rows.length ? <Callout tone="danger" title="Konflik jadwal">Buka sesi, lalu ganti fotografer atau reschedule. “Jeda kurang” berarti waktu perjalanan antarlokasi tidak cukup.</Callout> : null}
          <BookingTable rows={d.rows} label="Daftar sesi" storageKey="sesi" cols={["session", "booking", "locpkg", "photographer", "conflict", "status", "payment", "actions"]} bulk={["status", "assign", "tag"]} />
        </>
      ) : (
        <>
          <Legend />
          {range === "day" ? <DayTimeline groups={d.groups} /> : range === "week" ? <WeekGrid groups={d.groups} days={weekDays} onDay={(ms) => q.set({ range: "day", date: ymdIn(ms, "Asia/Jakarta") })} /> : <MonthGrid month={new Date(dayMs(date))} rows={d.rows} onDay={(ms) => q.set({ range: "day", date: ymdIn(ms, "Asia/Jakarta") })} />}
        </>
      )}
    </Page>
  );
}
