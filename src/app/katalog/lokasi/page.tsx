"use client";
import * as React from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Page, PageHeader, Toolbar, SearchInput } from "@/components/app/page";
import { Sheet } from "@/components/app/sheet";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Switch } from "@/components/ui/checkbox";
import { StatusBadge } from "@/components/ui/status-badge";
import { useDB, useNow } from "@/data/store";
import { saveLocation } from "@/data/actions";
import { useQuery } from "@/lib/query";
import { TZ_LABEL } from "@/domain/types";
import type { Location, LocationType } from "@/domain/types";

const TYPES: LocationType[] = ["Kampus", "Gedung wisuda", "Venue pernikahan", "Taman", "Pantai", "Outdoor", "Studio mitra", "Gedung kantor", "Lokasi pelanggan"];

export default function Lokasi() {
  const { db, ix } = useDB();
  const t = useNow();
  const q = useQuery();
  const [s, setS] = React.useState("");
  const prov = q.getList("prov"), type = q.getList("type");
  const [edit, setEdit] = React.useState<Location | null>(null);
  const upcoming = React.useMemo(() => { const m = new Map<string, number>(); db.bookings.forEach((b) => { if (!b.exception && Date.parse(b.start) > t) m.set(b.locationId, (m.get(b.locationId) ?? 0) + 1); }); return m; }, [db, t]);
  const rows = db.locations.filter((l) => { const r = ix.region.get(l.regionId)!; return (!prov.length || prov.includes(r.province)) && (!type.length || type.includes(l.type)) && (!s || (l.name + r.city).toLowerCase().includes(s.toLowerCase())); });
  return (
    <Page>
      <PageHeader title="Lokasi" description="Lokasi sesi dengan hierarki Provinsi → Kota → Lokasi. Zona waktu mengikuti kota; kapasitas = jumlah sesi paralel maksimum."
        actions={<Button variant="primary" onClick={() => setEdit({ id: `loc-${String(db.locations.length + 1).padStart(3, "0")}`, name: "", regionId: db.regions[0]!.id, type: "Outdoor", address: "", meetingPoint: "", access: "", capacityPerSlot: 2, openHour: 7, closeHour: 17, active: true })}><Plus />Tambah lokasi</Button>}>
        <Toolbar><SearchInput value={s} onChange={setS} placeholder="Cari lokasi atau kota" /><Combobox multiple label="Provinsi" value={prov} onChange={(v) => q.set({ prov: v })} options={Array.from(new Set(db.regions.map((r) => r.province))).map((p) => ({ value: p, label: p }))} /><Combobox multiple label="Jenis" value={type} onChange={(v) => q.set({ type: v })} options={TYPES.map((x) => ({ value: x, label: x }))} /></Toolbar>
      </PageHeader>
      <DataTable<Location> label="Lokasi" rows={rows} getId={(l) => l.id} onRowClick={(l) => setEdit({ ...l })} activeId={edit?.id} initialSort={{ id: "prov", dir: "asc" }}
        columns={[
          { id: "prov", header: "Provinsi / kota", cell: (l) => { const r = ix.region.get(l.regionId)!; return <span className="block"><span className="block">{r.province}</span><span className="text-xs text-ink-muted">{r.city} · {TZ_LABEL[r.tz]}</span></span>; }, sort: (l) => ix.region.get(l.regionId)!.province + ix.region.get(l.regionId)!.city },
          { id: "n", header: "Lokasi", cell: (l) => <span className="font-medium">{l.name}</span>, sort: (l) => l.name, hideable: false },
          { id: "t", header: "Jenis", cell: (l) => l.type },
          { id: "cap", header: "Paralel", align: "right", cell: (l) => l.capacityPerSlot },
          { id: "h", header: "Jam layanan", cell: (l) => `${String(l.openHour).padStart(2, "0")}.00–${l.closeHour}.00` },
          { id: "up", header: "Sesi mendatang", align: "right", cell: (l) => upcoming.get(l.id) ?? 0, sort: (l) => upcoming.get(l.id) ?? 0 },
          { id: "st", header: "Status", cell: (l) => <StatusBadge tone={l.active ? "success" : "neutral"}>{l.active ? "Aktif" : "Nonaktif"}</StatusBadge> },
        ]} />
      {edit ? (
        <Sheet open onClose={() => setEdit(null)} title={edit.name || "Lokasi baru"} sub={TZ_LABEL[ix.region.get(edit.regionId)!.tz] + " · " + ix.region.get(edit.regionId)!.city}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nama lokasi" className="col-span-2" required>{(p) => <Input {...p} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />}</Field>
            <Field label="Kota" hint="Zona waktu mengikuti kota">{(p) => <Combobox {...p} value={edit.regionId} onChange={(v) => setEdit({ ...edit, regionId: v })} options={db.regions.map((r) => ({ value: r.id, label: r.city, group: r.province, hint: TZ_LABEL[r.tz] }))} />}</Field>
            <Field label="Jenis">{(p) => <Combobox {...p} value={edit.type} onChange={(v) => setEdit({ ...edit, type: v as LocationType })} options={TYPES.map((x) => ({ value: x, label: x }))} />}</Field>
            <Field label="Alamat" className="col-span-2">{(p) => <Input {...p} value={edit.address} onChange={(e) => setEdit({ ...edit, address: e.target.value })} />}</Field>
            <Field label="Titik temu" className="col-span-2">{(p) => <Input {...p} value={edit.meetingPoint} onChange={(e) => setEdit({ ...edit, meetingPoint: e.target.value })} />}</Field>
            <Field label="Catatan akses" className="col-span-2">{(p) => <Textarea {...p} value={edit.access} onChange={(e) => setEdit({ ...edit, access: e.target.value })} />}</Field>
            <Field label="Sesi paralel maks.">{(p) => <Input {...p} inputMode="numeric" value={edit.capacityPerSlot} onChange={(e) => setEdit({ ...edit, capacityPerSlot: Number(e.target.value.replace(/\D/g, "")) || 0 })} />}</Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Buka (jam)">{(p) => <Input {...p} inputMode="numeric" value={edit.openHour} onChange={(e) => setEdit({ ...edit, openHour: Number(e.target.value.replace(/\D/g, "")) || 0 })} />}</Field>
              <Field label="Tutup (jam)">{(p) => <Input {...p} inputMode="numeric" value={edit.closeHour} onChange={(e) => setEdit({ ...edit, closeHour: Number(e.target.value.replace(/\D/g, "")) || 0 })} />}</Field>
            </div>
            <label className="col-span-2 flex items-center justify-between text-sm">Terima booking di lokasi ini<Switch checked={edit.active} onCheckedChange={(v) => setEdit({ ...edit, active: v })} /></label>
            <div className="col-span-2"><Button variant="primary" onClick={() => { const r = saveLocation(edit); r.ok ? (toast.success(r.message), setEdit(null)) : toast.error(r.message); }}>Simpan lokasi</Button></div>
          </div>
        </Sheet>
      ) : null}
    </Page>
  );
}
