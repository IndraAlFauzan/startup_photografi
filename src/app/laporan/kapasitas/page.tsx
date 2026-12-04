"use client";
import * as React from "react";
import { Page, PageHeader, StatStrip, Section } from "@/components/app/page";
import { ExportButton, Columns } from "@/components/app/report";
import { DataTable } from "@/components/ui/data-table";
import { useDerived, useNow } from "@/data/store";
import { editingLoad } from "@/domain/rules";
import { pct, num } from "@/lib/format";
import { cn } from "@/lib/utils";

type Row = { id: string; city: string; fl: number; editors: number; cap: number; demand: number; util: number; editing: number; editCap: number };
export default function KapasitasTim() {
  const t = useNow();
  const d = useDerived((db, ix) => {
    const rows: Row[] = db.regions.map((r) => {
      const pool = db.freelancers.filter((f) => f.active && f.regionId === r.id);
      const cap = pool.reduce((s, f) => s + f.maxSessionsPerDay * (7 - f.offDays.length), 0);
      const demand = db.bookings.filter((b) => !b.exception && ix.loc.get(b.locationId)!.regionId === r.id && Date.parse(b.start) >= t && Date.parse(b.start) < t + 7 * 86_400_000).length;
      const editing = pool.reduce((s, f) => s + editingLoad(db, ix, f.id), 0);
      return { id: r.id, city: r.city, fl: pool.length, editors: pool.filter((f) => f.canEdit).length, cap, demand, util: cap ? demand / cap : 0, editing, editCap: pool.reduce((s, f) => s + (f.canEdit ? f.maxEditing : 0), 0) };
    });
    const hist = [0, 1, 2, 3, 4, 5].map((n) => ({ label: n === 5 ? "5+" : String(n), value: db.freelancers.filter((f) => f.active).filter((f) => { const k = (ix.assignmentsByFreelancer.get(f.id) ?? []).filter((a) => a.status === "accepted" && a.role === "photographer" && (() => { const b = ix.booking.get(a.bookingId)!; return !b.exception && Date.parse(b.start) >= t && Date.parse(b.start) < t + 7 * 86_400_000; })()).length; return n === 5 ? k >= 5 : k === n; }).length }));
    return { rows, hist, active: db.freelancers.filter((f) => f.active).length };
  }, [Math.floor(t / 300000)]);
  const tot = d.rows.reduce((a, r) => ({ cap: a.cap + r.cap, demand: a.demand + r.demand, editing: a.editing + r.editing, editCap: a.editCap + r.editCap }), { cap: 0, demand: 0, editing: 0, editCap: 0 });
  return (
    <Page>
      <PageHeader title="Kapasitas Tim" description="Kapasitas sesi 7 hari ke depan berdasarkan domisili freelancer, hari libur rutin, dan batas sesi per hari; dibandingkan dengan sesi yang sudah dipesan." actions={<ExportButton name="kapasitas-tim" header={["Kota", "Freelancer", "Kapasitas 7 hari", "Sesi 7 hari", "Utilisasi", "Editing aktif", "Kapasitas editing"]} rows={d.rows.map((r) => [r.city, r.fl, r.cap, r.demand, Math.round(r.util * 100) + "%", r.editing, r.editCap])} />} />
      <StatStrip items={[{ label: "Freelancer aktif", value: num(d.active), href: "/freelancer" }, { label: "Utilisasi sesi 7 hari", value: pct(tot.cap ? tot.demand / tot.cap : 0, 1) }, { label: "Utilisasi editing", value: pct(tot.editCap ? tot.editing / tot.editCap : 0, 1), href: "/editing" }, { label: "Kota > 80%", value: d.rows.filter((r) => r.util > 0.8).length, tone: "danger", href: "/ketersediaan" }]} />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
        <Section title="Sebaran sesi per freelancer (7 hari)"><div className="rounded-lg border border-line p-4"><Columns data={d.hist} /></div></Section>
        <Section title="Per kota">
          <DataTable<Row> label="Kapasitas per kota" rows={d.rows} getId={(r) => r.id} initialSort={{ id: "u", dir: "desc" }}
            columns={[
              { id: "c", header: "Kota", cell: (r) => r.city, sort: (r) => r.city, hideable: false },
              { id: "f", header: "Freelancer", align: "right", cell: (r) => `${r.fl} (${r.editors} editor)` },
              { id: "d", header: "Sesi / kapasitas", align: "right", cell: (r) => `${r.demand} / ${r.cap}` },
              { id: "u", header: "Utilisasi", cell: (r) => <span className="flex items-center gap-2"><span className="h-1.5 w-24 overflow-hidden rounded-full bg-sunken"><span className={cn("block h-full rounded-full", r.util > 0.8 ? "bg-danger-fg" : "bg-accent")} style={{ width: `${Math.min(100, r.util * 100)}%` }} /></span><span className="tabular text-xs">{pct(r.util)}</span></span>, sort: (r) => r.util },
              { id: "e", header: "Editing", align: "right", cell: (r) => `${r.editing} / ${r.editCap}` },
            ]} />
        </Section>
      </div>
    </Page>
  );
}
