"use client";
import * as React from "react";
import Link from "next/link";
import { Page, PageHeader, Toolbar, Section, BarList } from "@/components/app/page";
import { usePeriod, ExportButton } from "@/components/app/report";
import { DataTable } from "@/components/ui/data-table";
import { useDerived, useNow } from "@/data/store";
import { acceptedPhotographer } from "@/domain/rules";
import { TZ_LABEL } from "@/domain/types";
import { rupiah, pct } from "@/lib/format";

type Row = { id: string; city: string; prov: string; tz: string; n: number; value: number; aov: number; unassigned: number; ontime: number; delivered: number; cancel: number };
export default function PerformaWilayah() {
  const t = useNow();
  const p = usePeriod(t);
  const rows = useDerived((db, ix) => db.regions.map<Row>((r) => {
    const bs = db.bookings.filter((b) => ix.loc.get(b.locationId)!.regionId === r.id && Date.parse(b.start) >= p.from && Date.parse(b.start) <= p.to + 14 * 86_400_000);
    const live = bs.filter((b) => !b.exception);
    const del = live.filter((b) => b.status === "delivered" && b.deliveredAt);
    const value = live.reduce((s, b) => s + b.price.total, 0);
    return { id: r.id, city: r.city, prov: r.province, tz: TZ_LABEL[r.tz], n: live.length, value, aov: live.length ? value / live.length : 0, unassigned: live.filter((b) => b.status === "scheduled" && !acceptedPhotographer(ix, b.id)).length, delivered: del.length, ontime: del.length ? del.filter((b) => Date.parse(b.deliveredAt!) <= Date.parse(b.editingDue!)).length / del.length : 0, cancel: bs.filter((b) => b.exception === "cancelled").length };
  }), [p.from]);
  const byProv = Array.from(rows.reduce((m, r) => m.set(r.prov, (m.get(r.prov) ?? 0) + r.value), new Map<string, number>()).entries()).sort((a, b) => b[1] - a[1]);
  return (
    <Page>
      <PageHeader title="Performa Wilayah" description="Per kota: jumlah & nilai sesi (periode + 14 hari ke depan), sesi tanpa fotografer, dan ketepatan pengiriman foto." actions={<ExportButton name="performa-wilayah" header={["Provinsi", "Kota", "Zona", "Sesi", "Nilai", "Rata-rata", "Tanpa fotografer", "Tepat waktu", "Batal"]} rows={rows.map((r) => [r.prov, r.city, r.tz, r.n, r.value, Math.round(r.aov), r.unassigned, Math.round(r.ontime * 100) + "%", r.cancel])} />}>
        <Toolbar>{p.control}</Toolbar>
      </PageHeader>
      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <Section title="Nilai per provinsi"><div className="rounded-lg border border-line p-4"><BarList items={byProv.map(([pv, v]) => ({ label: pv, value: v }))} format={rupiah} /></div></Section>
        <Section title="Per kota">
          <DataTable<Row> label="Performa per kota" rows={rows} getId={(r) => r.id} initialSort={{ id: "v", dir: "desc" }}
            columns={[
              { id: "c", header: "Kota", cell: (r) => <Link href={`/booking?city=${r.id}`} className="font-medium hover:underline">{r.city}</Link>, sort: (r) => r.city, hideable: false },
              { id: "tz", header: "Zona", cell: (r) => r.tz },
              { id: "n", header: "Sesi", align: "right", cell: (r) => r.n, sort: (r) => r.n },
              { id: "v", header: "Nilai", align: "right", cell: (r) => rupiah(r.value), sort: (r) => r.value },
              { id: "a", header: "Rata-rata", align: "right", cell: (r) => rupiah(r.aov), sort: (r) => r.aov },
              { id: "u", header: "Tanpa fotografer", align: "right", cell: (r) => (r.unassigned ? <Link href={`/booking?view=unassigned&city=${r.id}`} className="font-medium text-danger-fg hover:underline">{r.unassigned}</Link> : "0"), sort: (r) => r.unassigned },
              { id: "o", header: "Tepat waktu", align: "right", cell: (r) => (r.delivered ? pct(r.ontime) : "—"), sort: (r) => r.ontime },
              { id: "x", header: "Batal", align: "right", cell: (r) => r.cancel },
            ]} />
        </Section>
      </div>
    </Page>
  );
}
