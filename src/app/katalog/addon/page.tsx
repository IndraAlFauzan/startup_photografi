"use client";
import * as React from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Page, PageHeader } from "@/components/app/page";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { Switch } from "@/components/ui/checkbox";
import { StatusBadge } from "@/components/ui/status-badge";
import { useDB } from "@/data/store";
import { saveAddOn } from "@/data/actions";
import type { AddOn } from "@/domain/types";
import { rupiah } from "@/lib/format";

export default function AddOnPage() {
  const { db } = useDB();
  const [edit, setEdit] = React.useState<AddOn | null>(null);
  const used = (id: string) => db.bookings.filter((b) => b.price.addOns.some((a) => a.id === id)).length;
  return (
    <Page wide={false}>
      <PageHeader title="Add-on" description="Tambahan yang bisa dipilih pelanggan saat booking. Harga add-on ikut tersimpan di snapshot booking." actions={<Button variant="primary" onClick={() => setEdit({ id: `ad-${db.addOns.length + 1}`, name: "", price: 0, packageIds: [], locationIds: [], active: true })}><Plus />Tambah add-on</Button>} />
      <DataTable<AddOn> label="Add-on" rows={db.addOns} getId={(a) => a.id} onRowClick={(a) => setEdit({ ...a })}
        columns={[
          { id: "n", header: "Add-on", cell: (a) => <span className="font-medium">{a.name}</span>, sort: (a) => a.name, hideable: false },
          { id: "p", header: "Harga", align: "right", cell: (a) => rupiah(a.price), sort: (a) => a.price },
          { id: "pk", header: "Paket", cell: (a) => <span className="block max-w-[320px] truncate text-ink-muted">{a.packageIds.length === db.packages.length ? "Semua paket" : `${a.packageIds.length} paket`}</span> },
          { id: "l", header: "Lokasi", cell: (a) => (a.locationIds.length ? `${a.locationIds.length} lokasi` : "Semua lokasi") },
          { id: "u", header: "Dipakai", align: "right", cell: (a) => used(a.id) },
          { id: "s", header: "Status", cell: (a) => <StatusBadge tone={a.active ? "success" : "neutral"}>{a.active ? "Aktif" : "Nonaktif"}</StatusBadge> },
        ]} />
      {edit ? (
        <Dialog open onOpenChange={(o) => !o && setEdit(null)}>
          <DialogContent size="md" title={edit.name || "Add-on baru"} footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Batal</Button><Button variant="primary" onClick={() => { const r = saveAddOn(edit); r.ok ? (toast.success(r.message), setEdit(null)) : toast.error(r.message); }}>Simpan</Button></>}>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Nama" className="col-span-2" required>{(p) => <Input {...p} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />}</Field>
              <Field label="Harga (Rp)">{(p) => <Input {...p} inputMode="numeric" value={edit.price || ""} onChange={(e) => setEdit({ ...edit, price: Number(e.target.value.replace(/\D/g, "")) })} />}</Field>
              <label className="flex items-end justify-between pb-2 text-sm">Aktif<Switch checked={edit.active} onCheckedChange={(v) => setEdit({ ...edit, active: v })} /></label>
              <Field label="Berlaku untuk paket" className="col-span-2">{(p) => <Combobox {...p} multiple value={edit.packageIds} onChange={(v) => setEdit({ ...edit, packageIds: v })} options={db.packages.map((x) => ({ value: x.id, label: x.name, hint: x.service }))} />}</Field>
              <Field label="Hanya di lokasi" hint="Kosongkan untuk semua lokasi" className="col-span-2">{(p) => <Combobox {...p} multiple value={edit.locationIds} onChange={(v) => setEdit({ ...edit, locationIds: v })} options={db.locations.map((x) => ({ value: x.id, label: x.name }))} />}</Field>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </Page>
  );
}
