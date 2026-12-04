"use client";
import * as React from "react";
import Link from "next/link";
import { Page, PageHeader, Toolbar, StatStrip, Section } from "@/components/app/page";
import { usePeriod, ExportButton, Columns } from "@/components/app/report";
import { DataTable } from "@/components/ui/data-table";
import { useDerived, useNow } from "@/data/store";
import { editorOf } from "@/domain/rules";
import { pct, num } from "@/lib/format";

type Row = { id: string; name: string; n: number; ontime: number; avgLate: number; open: number; late: number };
export default function Delivery() {
  const t = useNow();
  const p = usePeriod(t);
  const d = useDerived((db, ix) => {
    const del = db.bookings.filter((b) => !b.exception && b.status === "delivered" && b.deliveredAt && Date.parse(b.deliveredAt) >= p.from);
    const diff = (b: typeof del[number]) => (Date.parse(b.deliveredAt!) - Date.parse(b.editingDue!)) / 86_400_000;
    const ontime = del.filter((b) => diff(b) <= 0).length;
    const dist = [-4, -3, -2, -1, 0, 1, 2].map((k) => ({ label: k < 0 ? `${-k} hr lebih awal` : k === 0 ? "Tepat" : `+${k} hr`, value: del.filter((b) => Math.round(diff(b)) === k || (k === -4 && diff(b) < -3.5) || (k === 2 && diff(b) > 1.5)).length }));
    const byEd = new Map<string, Row>();
    del.forEach((b) => { const e = editorOf(ix, b.id); if (!e) return; const r = byEd.get(e.freelancerId) ?? { id: e.freelancerId, name: ix.fl.get(e.freelancerId)!.name, n: 0, ontime: 0, avgLate: 0, open: 0, late: 0 }; r.n++; if (diff(b) <= 0) r.ontime++; else r.avgLate += diff(b); byEd.set(e.freelancerId, r); });
    db.bookings.filter((b) => !b.exception && (b.status === "editing" || b.status === "editing_queue")).forEach((b) => { const e = editorOf(ix, b.id); if (!e) return; const r = byEd.get(e.freelancerId) ?? { id: e.freelancerId, name: ix.fl.get(e.freelancerId)!.name, n: 0, ontime: 0, avgLate: 0, open: 0, late: 0 }; r.open++; if (b.editingDue && Date.parse(b.editingDue) < t) r.late++; byEd.set(e.freelancerId, r); });
    const rows = Array.from(byEd.values()).map((r) => ({ ...r, avgLate: r.n - r.ontime ? r.avgLate / (r.n - r.ontime) : 0 }));
    return { n: del.length, ontime, dist, rows, openLate: rows.reduce((s, r) => s + r.late, 0) };
  }, [p.from, Math.floor(t / 300000)]);
  return (
    <Page>
      <PageHeader title="Ketepatan Delivery" description="Foto dianggap tepat waktu bila dikirim paling lambat pada deadline editing (tanggal sesi + estimasi hari paket)." actions={<ExportButton name="ketepatan-delivery" header={["Editor", "Dikirim", "Tepat waktu", "Rata-rata terlambat (hari)", "Editing berjalan", "Terlambat berjalan"]} rows={d.rows.map((r) => [r.name, r.n, r.n ? Math.round((r.ontime / r.n) * 100) + "%" : "-", r.avgLate.toFixed(1), r.open, r.late])} />}>
        <Toolbar>{p.control}</Toolbar>
      </PageHeader>
      <StatStrip items={[{ label: "Foto dikirim", value: num(d.n), href: "/pengiriman?tab=terkirim" }, { label: "Tepat waktu", value: pct(d.n ? d.ontime / d.n : 0, 1) }, { label: "Terlambat", value: num(d.n - d.ontime), tone: "warning" }, { label: "Editing berjalan yang terlambat", value: num(d.openLate), tone: d.openLate ? "danger" : undefined, href: "/editing?view=late" }]} />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Section title="Selisih terhadap deadline"><div className="rounded-lg border border-line p-4"><Columns data={d.dist} /></div></Section>
        <Section title="Per editor">
          <DataTable<Row> label="Ketepatan per editor" rows={d.rows} getId={(r) => r.id} initialSort={{ id: "late", dir: "desc" }}
            columns={[
              { id: "n", header: "Editor", cell: (r) => <Link href={`/editing?editor=${r.id}`} className="font-medium hover:underline">{r.name}</Link>, sort: (r) => r.name, hideable: false },
              { id: "d", header: "Dikirim", align: "right", cell: (r) => r.n, sort: (r) => r.n },
              { id: "o", header: "Tepat waktu", align: "right", cell: (r) => (r.n ? pct(r.ontime / r.n) : "—"), sort: (r) => (r.n ? r.ontime / r.n : 1) },
              { id: "a", header: "Rata-rata telat", align: "right", cell: (r) => (r.avgLate ? `${r.avgLate.toFixed(1)} hari` : "—") },
              { id: "op", header: "Berjalan", align: "right", cell: (r) => r.open },
              { id: "late", header: "Terlambat berjalan", align: "right", cell: (r) => (r.late ? <span className="font-medium text-danger-fg">{r.late}</span> : "0"), sort: (r) => r.late },
            ]} />
        </Section>
      </div>
    </Page>
  );
}
