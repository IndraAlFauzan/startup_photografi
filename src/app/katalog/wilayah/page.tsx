"use client";
import * as React from "react";
import { toast } from "sonner";
import { Page, PageHeader } from "@/components/app/page";
import { DataTable } from "@/components/ui/data-table";
import { Switch } from "@/components/ui/checkbox";
import { useDB, useNow } from "@/data/store";
import { toggleRegion } from "@/data/actions";
import { TZ_LABEL } from "@/domain/types";
import type { Region } from "@/domain/types";

export default function Wilayah() {
  const { db, ix } = useDB();
  const t = useNow();
  const stats = React.useMemo(() => new Map(db.regions.map((r) => [r.id, { loc: db.locations.filter((l) => l.regionId === r.id).length, fl: db.freelancers.filter((f) => f.active && f.coverage.includes(r.id)).length, up: db.bookings.filter((b) => !b.exception && Date.parse(b.start) > t && ix.loc.get(b.locationId)!.regionId === r.id).length }])), [db, ix, t]);
  return (
    <Page wide={false}>
      <PageHeader title="Wilayah Operasional" description="Kota tempat bisnis menerima booking. Menonaktifkan kota menutup booking baru di sana; sesi yang sudah terjadwal harus diselesaikan dulu. Zona waktu dipakai untuk semua jadwal di kota tersebut." />
      <DataTable<Region> label="Wilayah" rows={db.regions} getId={(r) => r.id} initialSort={{ id: "p", dir: "asc" }}
        columns={[
          { id: "p", header: "Provinsi", cell: (r) => r.province, sort: (r) => r.province + r.city, hideable: false },
          { id: "c", header: "Kota", cell: (r) => <span className="font-medium">{r.city}</span>, sort: (r) => r.city },
          { id: "tz", header: "Zona waktu", cell: (r) => `${TZ_LABEL[r.tz]} (${r.tz})`, sort: (r) => r.tz },
          { id: "l", header: "Lokasi", align: "right", cell: (r) => stats.get(r.id)!.loc },
          { id: "f", header: "Freelancer melayani", align: "right", cell: (r) => stats.get(r.id)!.fl, sort: (r) => stats.get(r.id)!.fl },
          { id: "u", header: "Sesi mendatang", align: "right", cell: (r) => stats.get(r.id)!.up, sort: (r) => stats.get(r.id)!.up },
          { id: "a", header: "Menerima booking", cell: (r) => <Switch checked={r.active} aria-label={`Aktifkan ${r.city}`} onCheckedChange={() => { const x = toggleRegion(r.id); x.ok ? toast.success(x.message) : toast.error(x.message); }} /> },
        ]} />
    </Page>
  );
}
