"use client";
import * as React from "react";
import { toast } from "sonner";
import { Page, PageHeader, Toolbar, SearchInput } from "@/components/app/page";
import { Sheet } from "@/components/app/sheet";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Switch } from "@/components/ui/checkbox";
import { StatusBadge } from "@/components/ui/status-badge";
import { Callout } from "@/components/ui/callout";
import { useDB } from "@/data/store";
import { setPackagePrice, savePackageMeta } from "@/data/actions";
import { useQuery } from "@/lib/query";
import type { Package } from "@/domain/types";
import { rupiah } from "@/lib/format";

export default function Paket() {
  const { db, ix } = useDB();
  const q = useQuery();
  const [s, setS] = React.useState("");
  const svc = q.getList("svc");
  const id = q.get("id");
  const rows = db.packages.filter((p) => (!svc.length || svc.includes(p.service)) && (!s || p.name.toLowerCase().includes(s.toLowerCase())));
  const p = id ? db.packages.find((x) => x.id === id) : undefined;
  const range = (p: Package) => { const ps = p.locations.filter((l) => l.active).map((l) => l.price); return ps.length ? `${rupiah(Math.min(...ps))} – ${rupiah(Math.max(...ps))}` : "—"; };
  return (
    <Page>
      <PageHeader title="Paket" description="Harga berbeda per kota (lokasi diisi pelanggan) dan per lokasi khusus seperti gedung wisuda. Booking menyimpan snapshot harga, jadi perubahan hanya berlaku untuk booking baru.">
        <Toolbar><SearchInput value={s} onChange={setS} placeholder="Cari paket" /><Combobox multiple label="Layanan" value={svc} onChange={(v) => q.set({ svc: v })} options={Array.from(new Set(db.packages.map((x) => x.service))).map((x) => ({ value: x, label: x }))} /></Toolbar>
      </PageHeader>
      <DataTable<Package> label="Paket" rows={rows} getId={(x) => x.id} onRowClick={(x) => q.set({ id: x.id })} activeId={id} initialSort={{ id: "svc", dir: "asc" }}
        columns={[
          { id: "n", header: "Paket", cell: (x) => <span className="font-medium">{x.name}</span>, sort: (x) => x.name, hideable: false },
          { id: "svc", header: "Layanan", cell: (x) => x.service, sort: (x) => x.service },
          { id: "d", header: "Durasi", align: "right", cell: (x) => `${x.durationMin} mnt`, sort: (x) => x.durationMin },
          { id: "ph", header: "Fotografer", align: "right", cell: (x) => x.photographers },
          { id: "out", header: "File / edit", align: "right", cell: (x) => `${x.photos} / ${x.edited}` },
          { id: "eta", header: "Selesai", align: "right", cell: (x) => `${x.etaDays} hari` },
          { id: "loc", header: "Kota / lokasi khusus", align: "right", cell: (x) => { const act = x.locations.filter((l) => l.active); const c = act.filter((l) => ix.loc.get(l.locationId)?.type === "Lokasi pelanggan").length; return `${c} kota · ${act.length - c} khusus`; } },
          { id: "pr", header: "Rentang harga", cell: (x) => <span className="tabular">{range(x)}</span> },
          { id: "ev", header: "Event", cell: (x) => (x.eventId ? <StatusBadge tone="info">Khusus event</StatusBadge> : "—") },
          { id: "st", header: "Status", cell: (x) => <StatusBadge tone={x.active ? "success" : "neutral"}>{x.active ? "Aktif" : "Nonaktif"}</StatusBadge> },
        ]} />
      {p ? <PackageSheet p={p} onClose={() => q.set({ id: null })} /> : null}
    </Page>
  );
}

function PackageSheet({ p, onClose }: { p: Package; onClose: () => void }) {
  const { db, ix } = useDB();
  const [m, setM] = React.useState({ name: p.name, description: p.description, facilities: p.facilities.join("\n"), durationMin: p.durationMin, photos: p.photos, edited: p.edited, etaDays: p.etaDays, active: p.active });
  const [prices, setPrices] = React.useState<Record<string, string>>({});
  const [addLoc, setAddLoc] = React.useState("");
  React.useEffect(() => { setM({ name: p.name, description: p.description, facilities: p.facilities.join("\n"), durationMin: p.durationMin, photos: p.photos, edited: p.edited, etaDays: p.etaDays, active: p.active }); setPrices({}); }, [p.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open onClose={onClose} title={p.name} sub={`${p.service} · ${p.locations.filter((l) => ix.loc.get(l.locationId)?.type === "Lokasi pelanggan").length} kota · ${p.locations.filter((l) => ix.loc.get(l.locationId)?.type !== "Lokasi pelanggan").length} lokasi khusus`} width={760}>
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-3 gap-3">
          <Field label="Nama paket" className="col-span-3">{(f) => <Input {...f} value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} />}</Field>
          <Field label="Keterangan (tampil di website)" className="col-span-3">{(f) => <Textarea {...f} value={m.description} onChange={(e) => setM({ ...m, description: e.target.value })} />}</Field>
          <Field label="Isi paket — satu per baris (tampil sebagai daftar centang)" className="col-span-3">{(f) => <Textarea {...f} rows={5} value={m.facilities} onChange={(e) => setM({ ...m, facilities: e.target.value })} />}</Field>
          {(["durationMin", "photos", "edited", "etaDays"] as const).map((k) => <Field key={k} label={{ durationMin: "Durasi (menit)", photos: "Jumlah file", edited: "Foto edit", etaDays: "Selesai (hari)" }[k]}>{(f) => <Input {...f} inputMode="numeric" value={m[k]} onChange={(e) => setM({ ...m, [k]: Number(e.target.value.replace(/\D/g, "")) || 0 })} />}</Field>)}
          <label className="flex items-end justify-between gap-2 pb-2 text-sm">Aktif<Switch checked={m.active} onCheckedChange={(v) => setM({ ...m, active: v })} /></label>
          <div className="col-span-3"><Button variant="primary" onClick={() => { const r = savePackageMeta(p.id, { ...m, facilities: m.facilities.split("\n") }); r.ok ? toast.success(r.message) : toast.error(r.message); }}>Simpan detail paket</Button></div>
        </div>
        <div>
          <h3 className="mb-1 text-sm font-semibold">Harga</h3>
          <Callout tone="info" title="Harga mengikuti lokasi">Di website pelanggan memilih <b>kota</b> dulu dan mengetik alamatnya sendiri, lalu melihat harga paket untuk kota itu. Lokasi khusus (gedung wisuda, venue) dipakai untuk booking event. Booking yang sudah ada tetap memakai harga saat dipesan.</Callout>
          {([["Harga per kota — lokasi diisi pelanggan", p.locations.filter((pl) => ix.loc.get(pl.locationId)?.type === "Lokasi pelanggan")], ["Lokasi khusus — gedung wisuda, venue, studio", p.locations.filter((pl) => ix.loc.get(pl.locationId)?.type !== "Lokasi pelanggan")]] as const).map(([title, rows]) => rows.length ? (
          <div key={title} className="mt-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{title} · {rows.filter((x) => x.active).length} aktif</div>
          <table className="mt-1 w-full text-sm"><thead><tr className="border-b border-line text-left text-xs text-ink-muted"><th className="py-2 font-medium">{title.startsWith("Harga per kota") ? "Kota" : "Lokasi"}</th><th className="py-2 font-medium">Harga (Rp)</th><th className="py-2 font-medium">Aktif</th><th /></tr></thead>
            <tbody>{rows.map((pl) => { const l = ix.loc.get(pl.locationId)!; const custom = l.type === "Lokasi pelanggan"; const v = prices[pl.locationId] ?? String(pl.price); const dirty = Number(v) !== pl.price; return (
              <tr key={pl.locationId} className="border-b border-line">
                <td className="py-1.5">{custom ? <span className="block">{ix.region.get(l.regionId)!.city}</span> : <><span className="block">{l.name}</span><span className="text-xs text-ink-muted">{ix.region.get(l.regionId)!.city}</span></>}</td>
                <td className="py-1.5"><Input aria-label={`Harga ${l.name}`} inputMode="numeric" className="h-control-sm w-36" value={v} onChange={(e) => setPrices({ ...prices, [pl.locationId]: e.target.value.replace(/\D/g, "") })} /></td>
                <td className="py-1.5"><Switch checked={pl.active} aria-label={`Aktif di ${l.name}`} onCheckedChange={(a) => { const r = setPackagePrice(p.id, pl.locationId, pl.price, a); toast.success(a ? `Tersedia di ${l.name}` : `Tidak dijual di ${l.name}`, { description: r.message }); }} /></td>
                <td className="py-1.5 text-right">{dirty ? <Button size="sm" variant="primary" onClick={() => { const r = setPackagePrice(p.id, pl.locationId, Number(v), pl.active); r.ok ? toast.success(r.message) : toast.error(r.message); setPrices((x) => { const n = { ...x }; delete n[pl.locationId]; return n; }); }}>Simpan</Button> : null}</td>
              </tr>
            ); })}</tbody></table>
          </div>
          ) : null)}
          <div className="mt-3 flex items-center gap-2">
            <Combobox value={addLoc} onChange={setAddLoc} placeholder="Tambah lokasi…" className="w-72" options={db.locations.filter((l) => !p.locations.some((x) => x.locationId === l.id)).map((l) => ({ value: l.id, label: l.name, group: ix.region.get(l.regionId)!.city }))} />
            <Button disabled={!addLoc} onClick={() => { const base = p.locations[0]?.price ?? 500_000; const r = setPackagePrice(p.id, addLoc, base, true); r.ok ? toast.success("Lokasi ditambahkan dengan harga dasar; sesuaikan bila perlu") : toast.error(r.message); setAddLoc(""); }}>Tambah</Button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
