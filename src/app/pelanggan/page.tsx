"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Merge, Pencil } from "lucide-react";
import { Page, PageHeader, Toolbar, SearchInput } from "@/components/app/page";
import { ViewChips } from "@/components/app/views";
import { Sheet, KV } from "@/components/app/sheet";
import { BookingTable } from "@/components/app/booking-table";
import { Tag } from "@/components/app/bits";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Callout } from "@/components/ui/callout";
import { useDB } from "@/data/store";
import { saveCustomer, mergeCustomers, dismissDuplicate } from "@/data/actions";
import { useQuery, useQueryText } from "@/lib/query";
import type { Customer } from "@/domain/types";
import { dateLabel, rupiah } from "@/lib/format";

export default function Pelanggan() {
  const { db, ix } = useDB();
  const q = useQuery();
  const view = q.get("view", "all");
  const [text, setText] = useQueryText("q");
  const city = q.getList("city");
  const id = q.get("id");
  const stats = React.useMemo(() => new Map(db.customers.map((c) => { const bs = ix.bookingsByCustomer.get(c.id) ?? []; const live = bs.filter((b) => !b.exception); return [c.id, { n: live.length, spend: live.reduce((s, b) => s + b.price.total, 0), last: bs.map((b) => b.start).sort().at(-1) ?? "" }]; })), [db, ix]);
  const sl = (q.get("q") || "").toLowerCase();
  const rows = db.customers.filter((c) => (view === "dup" ? !!c.possibleDuplicateOf : view === "repeat" ? stats.get(c.id)!.n > 1 : true) && (!city.length || city.includes(c.regionId)) && (!sl || c.name.toLowerCase().includes(sl) || c.phone.includes(sl) || c.email.toLowerCase().includes(sl)));
  const c = id ? ix.customer.get(id) : undefined;
  return (
    <Page>
      <PageHeader title="Pelanggan" description="Data pelanggan dari semua kota. Sistem menandai kemungkinan duplikat (nomor HP sama, nama mirip) — gabungkan agar riwayat booking menyatu.">
        <ViewChips value={view} onChange={(v) => q.set({ view: v === "all" ? null : v })} views={[{ id: "all", label: "Semua", count: db.customers.length }, { id: "repeat", label: "Pelanggan berulang", count: db.customers.filter((x) => stats.get(x.id)!.n > 1).length }, { id: "dup", label: "Kemungkinan duplikat", count: db.customers.filter((x) => x.possibleDuplicateOf).length, tone: "warning" }]} />
        <Toolbar><SearchInput value={text} onChange={setText} placeholder="Cari nama, HP, atau email" /><Combobox multiple label="Kota domisili" value={city} onChange={(v) => q.set({ city: v })} options={db.regions.map((r) => ({ value: r.id, label: r.city, group: r.province }))} /></Toolbar>
      </PageHeader>
      <DataTable<Customer> label="Pelanggan" rows={rows} getId={(x) => x.id} onRowClick={(x) => q.set({ id: x.id })} activeId={id} initialSort={{ id: "last", dir: "desc" }} storageKey="pelanggan"
        columns={[
          { id: "name", header: "Nama", cell: (x) => <span className="flex items-center gap-2 font-medium">{x.name}{x.possibleDuplicateOf ? <Tag>Duplikat?</Tag> : null}</span>, sort: (x) => x.name, hideable: false },
          { id: "phone", header: "WhatsApp", cell: (x) => <span className="tabular">{x.phone}</span> },
          { id: "email", header: "Email", cell: (x) => <span className="text-ink-muted">{x.email || "—"}</span>, defaultHidden: true },
          { id: "city", header: "Kota", cell: (x) => ix.region.get(x.regionId)!.city, sort: (x) => ix.region.get(x.regionId)!.city },
          { id: "n", header: "Booking", align: "right", cell: (x) => stats.get(x.id)!.n, sort: (x) => stats.get(x.id)!.n },
          { id: "spend", header: "Total transaksi", align: "right", cell: (x) => rupiah(stats.get(x.id)!.spend), sort: (x) => stats.get(x.id)!.spend },
          { id: "last", header: "Sesi terakhir/berikut", cell: (x) => (stats.get(x.id)!.last ? dateLabel(stats.get(x.id)!.last) : "—"), sort: (x) => stats.get(x.id)!.last },
          { id: "since", header: "Pelanggan sejak", cell: (x) => dateLabel(x.createdAt), sort: (x) => x.createdAt, defaultHidden: true },
        ]} />
      {c ? <CustomerSheet c={c} onClose={() => q.set({ id: null })} /> : null}
    </Page>
  );
}

function CustomerSheet({ c, onClose }: { c: Customer; onClose: () => void }) {
  const { db, ix } = useDB();
  const [edit, setEdit] = React.useState(false);
  const [f, setF] = React.useState(c);
  React.useEffect(() => { setF(c); setEdit(false); }, [c]);
  const dup = c.possibleDuplicateOf ? ix.customer.get(c.possibleDuplicateOf) : undefined;
  const bookings = ix.bookingsByCustomer.get(c.id) ?? [];
  const conv = db.conversations.find((x) => x.customerId === c.id);
  return (
    <Sheet open onClose={onClose} title={c.name} sub={`${c.phone} · ${ix.region.get(c.regionId)!.city}`} width={720} actions={<Button size="sm" onClick={() => setEdit((e) => !e)}><Pencil />{edit ? "Batal ubah" : "Ubah"}</Button>}>
      <div className="flex flex-col gap-5">
        {dup ? <Callout tone="warning" title={`Mungkin sama dengan ${dup.name}`} action={<><Button size="sm" variant="primary" onClick={() => { const r = mergeCustomers(dup.id, c.id); toast.success(r.message); onClose(); }}><Merge />Gabungkan ke {dup.name}</Button><Button size="sm" onClick={() => { dismissDuplicate(c.id); toast.success("Ditandai sebagai pelanggan berbeda"); }}>Bukan duplikat</Button></>}>Nomor {dup.phone} sama. Booking & percakapan akan dipindahkan ke data lama.</Callout> : null}
        {edit ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nama">{(p) => <Input {...p} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
            <Field label="WhatsApp">{(p) => <Input {...p} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />}</Field>
            <Field label="Email">{(p) => <Input {...p} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />}</Field>
            <Field label="Kota">{(p) => <Combobox {...p} value={f.regionId} onChange={(v) => setF({ ...f, regionId: v })} options={db.regions.map((r) => ({ value: r.id, label: r.city, group: r.province }))} />}</Field>
            <Field label="Catatan" className="col-span-2">{(p) => <Textarea {...p} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />}</Field>
            <div className="col-span-2"><Button variant="primary" onClick={() => { const r = saveCustomer(f); r.ok ? (toast.success(r.message), setEdit(false)) : toast.error(r.message); }}>Simpan</Button></div>
          </div>
        ) : <KV items={[["Email", c.email || "—"], ["Pelanggan sejak", dateLabel(c.createdAt)], ["Catatan", c.notes || "—"], ["Percakapan", conv ? <Link key="i" href={`/inbox?id=${conv.id}`} className="font-medium text-accent hover:underline">Buka di Customer Inbox</Link> : "Belum ada"]]} />}
        <div><h3 className="mb-2 text-sm font-semibold">Riwayat booking ({bookings.length})</h3><BookingTable rows={bookings} label="Booking pelanggan" bulk={[]} cols={["id", "package", "location", "session", "status", "payment"]} initialSort={{ id: "session", dir: "desc" }} exportName={`pelanggan-${c.id}`} /></div>
      </div>
    </Sheet>
  );
}
