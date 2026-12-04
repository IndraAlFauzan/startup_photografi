"use client";
import * as React from "react";
import { MapPin } from "lucide-react";
import { Page, PageHeader, Toolbar, SearchInput } from "@/components/app/page";
import { GeoFilterBar, useGeoFilter } from "@/components/app/filters";
import { DayTimeline, Legend, type Group } from "@/components/app/calendar";
import { DateNav } from "@/components/app/date-nav";
import { openBooking } from "@/components/app/booking-drawer";
import { WorkStatus, PayStatus, BookingRef } from "@/components/app/bits";
import { StatStrip } from "@/components/app/page";
import { useDerived, useNow } from "@/data/store";
import { useQuery } from "@/lib/query";
import { acceptedPhotographer, bookingConflicts, locationLoad } from "@/domain/rules";
import { TZ_LABEL } from "@/domain/types";
import { timeLabel, ymdIn, dayLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function Jadwal() {
  const t = useNow();
  const q = useQuery();
  const date = q.get("date", ymdIn(t, "Asia/Jakarta"));
  const [s, setS] = React.useState("");
  const geo = useGeoFilter();
  const data = useDerived((db, ix) => {
    const rows = db.bookings.filter((b) => { const tz = ix.region.get(ix.loc.get(b.locationId)!.regionId)!.tz; return ymdIn(b.start, tz) === date && geo.match(b, ix); });
    const by = new Map<string, typeof rows>();
    rows.forEach((b) => by.set(b.locationId, [...(by.get(b.locationId) ?? []), b]));
    const groups: Group[] = Array.from(by.entries()).map(([id, list]) => { const l = ix.loc.get(id)!; const r = ix.region.get(l.regionId)!; return { id, label: l.name, sub: `${r.city} · ${TZ_LABEL[r.tz]}`, rows: list.sort((a, b) => a.start.localeCompare(b.start)) }; }).sort((a, b) => b.rows.length - a.rows.length);
    const live = rows.filter((b) => !b.exception);
    const over = groups.filter((g) => g.rows.some((b) => !b.exception && locationLoad(db, ix, g.id, Date.parse(b.start), Date.parse(b.end)).used > ix.loc.get(g.id)!.capacityPerSlot)).length;
    return { groups, live: live.length, unassigned: live.filter((b) => b.status === "scheduled" && !acceptedPhotographer(ix, b.id)).length, conflict: live.filter((b) => b.status === "scheduled" && bookingConflicts(db, ix, b).some((c) => c.kind === "overlap")).length, over, ix };
  }, [date, geo.match]);
  const sl = s.toLowerCase();
  const groups = sl ? data.groups.filter((g) => g.label.toLowerCase().includes(sl) || g.sub?.toLowerCase().includes(sl)) : data.groups;
  return (
    <Page>
      <PageHeader title="Jadwal Sesi" description="Sesi per lokasi untuk satu tanggal. Jam ditampilkan dalam zona waktu masing-masing lokasi (WIB, WITA, WIT).">
        <Toolbar>
          <DateNav value={date} onChange={(v) => q.set({ date: v })} now={t} />
          <SearchInput value={s} onChange={setS} placeholder="Cari lokasi atau kota" />
          <GeoFilterBar />
        </Toolbar>
      </PageHeader>
      <StatStrip items={[
        { label: "Sesi aktif", value: data.live, note: dayLabel(Date.parse(date + "T05:00:00Z"), "Asia/Jakarta") },
        { label: "Lokasi", value: data.groups.length, note: `${data.over} melebihi kapasitas paralel` },
        { label: "Tanpa fotografer", value: data.unassigned, tone: data.unassigned ? "danger" : undefined, href: `/sesi?view=unassigned&date=${date}` },
        { label: "Bentrok", value: data.conflict, tone: data.conflict ? "danger" : undefined, href: `/sesi?view=conflict&date=${date}` },
      ]} />
      <Legend />
      <DayTimeline groups={groups} />
      <div className="grid gap-4 lg:grid-cols-2">
        {groups.map((g) => (
          <section key={g.id} className="overflow-hidden rounded-lg border border-line">
            <header className="flex items-center gap-2 border-b border-line bg-sunken px-4 py-2 text-sm"><MapPin className="size-3.5 text-ink-subtle" /><span className="truncate font-medium">{g.label}</span><span className="truncate text-xs text-ink-muted">{g.sub}</span></header>
            <ul>{g.rows.map((b, i) => { const tz = data.ix.region.get(data.ix.loc.get(b.locationId)!.regionId)!.tz; const a = acceptedPhotographer(data.ix, b.id); return (
              <li key={b.id} onClick={() => openBooking(b.id)} className={cn("grid cursor-pointer grid-cols-[92px_1fr_auto] items-center gap-3 border-b border-line px-4 py-2 text-sm last:border-b-0 hover:bg-sunken", i % 2 === 1 && "bg-[color-mix(in_srgb,var(--sunken)_55%,var(--surface))]")}>
                <span className="tabular text-ink-muted">{timeLabel(b.start, tz)}–{timeLabel(b.end, tz)}</span>
                <span className="min-w-0"><span className="flex items-center gap-2"><BookingRef id={b.id} /><span className="truncate font-medium">{data.ix.customer.get(b.customerId)!.name}</span></span><span className="block truncate text-xs text-ink-muted">{data.ix.pkg.get(b.packageId)!.name} · {a ? data.ix.fl.get(a.freelancerId)!.name : <span className="font-medium text-danger-fg">belum ada fotografer</span>}</span></span>
                <span className="flex flex-col items-end gap-1"><WorkStatus b={b} /><PayStatus b={b} /></span>
              </li>
            ); })}</ul>
          </section>
        ))}
      </div>
    </Page>
  );
}
