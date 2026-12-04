"use client";
import * as React from "react";
import Link from "next/link";
import { Page, PageHeader, Toolbar, SearchInput, StatStrip } from "@/components/app/page";
import { DataTable } from "@/components/ui/data-table";
import { Combobox } from "@/components/ui/combobox";
import { StatusBadge } from "@/components/ui/status-badge";
import { useDerived, useNow } from "@/data/store";
import { useQuery } from "@/lib/query";
import { editingLoad } from "@/domain/rules";
import type { Freelancer } from "@/domain/types";
import { ymdIn } from "@/lib/format";
import { cn } from "@/lib/utils";

type Row = { f: Freelancer; city: string; week: number; peak: number; peakDay: string; editing: number; late: number; util: number };
export default function Workload() {
  const t = useNow();
  const q = useQuery();
  const city = q.getList("city");
  const [s, setS] = React.useState("");
  const d = useDerived((db, ix) => {
    const rows: Row[] = db.freelancers.filter((f) => f.active).map((f) => {
      const as = (ix.assignmentsByFreelancer.get(f.id) ?? []).filter((a) => a.status === "accepted" && a.role === "photographer");
      const per = new Map<string, number>();
      let week = 0;
      as.forEach((a) => { const b = ix.booking.get(a.bookingId)!; const st = Date.parse(b.start); if (b.exception || st < t || st > t + 7 * 86_400_000) return; week++; const k = ymdIn(st, ix.region.get(ix.loc.get(b.locationId)!.regionId)!.tz); per.set(k, (per.get(k) ?? 0) + 1); });
      const peakE = Array.from(per.entries()).sort((a, b) => b[1] - a[1])[0];
      const ed = editingLoad(db, ix, f.id);
      const late = db.bookings.filter((b) => !b.exception && (b.status === "editing" || b.status === "editing_queue") && b.editingDue && Date.parse(b.editingDue) < t && (ix.assignmentsByBooking.get(b.id) ?? []).some((a) => a.freelancerId === f.id && a.status === "accepted")).length;
      return { f, city: ix.region.get(f.regionId)!.city, week, peak: peakE?.[1] ?? 0, peakDay: peakE?.[0] ?? "", editing: ed, late, util: Math.max((peakE?.[1] ?? 0) / f.maxSessionsPerDay, ed / f.maxEditing) };
    });
    return { rows, regions: db.regions };
  }, [Math.floor(t / 300000)]);
  const rows = d.rows.filter((r) => (!city.length || city.includes(r.f.regionId)) && (!s || r.f.name.toLowerCase().includes(s.toLowerCase())));
  const over = rows.filter((r) => r.util >= 1).length;
  return (
    <Page>
      <PageHeader title="Workload" description="Beban kerja freelancer aktif: sesi 7 hari ke depan, hari tersibuk dibanding kapasitas harian, dan editing paralel dibanding batasnya.">
        <StatStrip items={[{ label: "Freelancer aktif", value: rows.length }, { label: "Penuh / melebihi kapasitas", value: over, tone: over ? "danger" : undefined }, { label: "Tanpa sesi 7 hari", value: rows.filter((r) => r.week === 0).length, note: "Kandidat untuk penugasan berikutnya" }, { label: "Punya editing terlambat", value: rows.filter((r) => r.late).length, tone: "warning", href: "/editing?view=late" }]} />
        <Toolbar><SearchInput value={s} onChange={setS} placeholder="Cari freelancer" /><Combobox multiple label="Domisili" value={city} onChange={(v) => q.set({ city: v })} options={d.regions.map((r) => ({ value: r.id, label: r.city, group: r.province }))} /></Toolbar>
      </PageHeader>
      <DataTable<Row> label="Workload freelancer" rows={rows} getId={(r) => r.f.id} initialSort={{ id: "util", dir: "desc" }}
        columns={[
          { id: "n", header: "Freelancer", cell: (r) => <Link href={`/freelancer?id=${r.f.id}`} className="font-medium hover:underline">{r.f.name}</Link>, sort: (r) => r.f.name, hideable: false },
          { id: "c", header: "Domisili", cell: (r) => r.city, sort: (r) => r.city },
          { id: "w", header: "Sesi 7 hari", align: "right", cell: (r) => r.week, sort: (r) => r.week },
          { id: "p", header: "Hari tersibuk", cell: (r) => (r.peak ? `${r.peak}/${r.f.maxSessionsPerDay} · ${r.peakDay.slice(5)}` : "—"), sort: (r) => r.peak / r.f.maxSessionsPerDay },
          { id: "e", header: "Editing paralel", cell: (r) => `${r.editing}/${r.f.maxEditing}`, sort: (r) => r.editing / r.f.maxEditing },
          { id: "util", header: "Beban puncak", cell: (r) => <span className="flex items-center gap-2"><span className="h-1.5 w-24 overflow-hidden rounded-full bg-sunken"><span className={cn("block h-full rounded-full", r.util >= 1 ? "bg-danger-fg" : r.util >= 0.8 ? "bg-warning-fg" : "bg-accent")} style={{ width: `${Math.min(100, r.util * 100)}%` }} /></span><span className="tabular text-xs">{Math.round(r.util * 100)}%</span></span>, sort: (r) => r.util },
          { id: "l", header: "Editing terlambat", align: "right", cell: (r) => (r.late ? <StatusBadge tone="danger">{r.late}</StatusBadge> : "0"), sort: (r) => r.late },
        ]} />
    </Page>
  );
}
