"use client";
import * as React from "react";
import { toast } from "sonner";
import { Plus, Pencil } from "lucide-react";
import { Page, PageHeader, Toolbar, SearchInput, Section } from "@/components/app/page";
import { BookingTable } from "@/components/app/booking-table";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { StatusBadge } from "@/components/ui/status-badge";
import { LocationCell } from "@/components/app/bits";
import { useDB, useNow } from "@/data/store";
import { saveEvent } from "@/data/actions";
import { useQuery } from "@/lib/query";
import { acceptedPhotographer } from "@/domain/rules";
import type { PhotoEvent, EventStatus } from "@/domain/types";
import { dateLabel, ymdIn, num } from "@/lib/format";
import { cn } from "@/lib/utils";

const tone: Record<EventStatus, "neutral" | "info" | "success" | "warning"> = { Draft: "neutral", Dibuka: "info", Berlangsung: "warning", Selesai: "success" };

export default function EventPage() {
  const { db, ix } = useDB();
  const t = useNow();
  const q = useQuery();
  const [s, setS] = React.useState("");
  const [edit, setEdit] = React.useState<PhotoEvent | null>(null);
  const sel = q.get("id");
  const stats = React.useMemo(() => new Map(db.events.map((e) => { const bs = db.bookings.filter((b) => b.eventId === e.id); return [e.id, { total: bs.filter((b) => !b.exception).length, un: bs.filter((b) => !b.exception && b.status === "scheduled" && !acceptedPhotographer(ix, b.id)).length, rows: bs }]; })), [db, ix]);
  const rows = db.events.filter((e) => !s || e.name.toLowerCase().includes(s.toLowerCase()));
  const ev = sel ? ix.event.get(sel) : undefined;
  return (
    <Page>
      <PageHeader title="Event" description="Event (mis. wisuda kampus) terpisah dari lokasi: satu lokasi bisa punya banyak event, masing-masing dengan periode, kapasitas harian, dan paket khusus."
        actions={<Button variant="primary" onClick={() => setEdit({ id: `ev-${db.events.length + 1}`, name: "", type: "Wisuda", locationId: db.locations[0]!.id, start: ymdIn(t, "Asia/Jakarta"), end: ymdIn(t, "Asia/Jakarta"), capacityPerDay: 40, packageIds: [], status: "Draft" })}><Plus />Event baru</Button>}>
        <Toolbar><SearchInput value={s} onChange={setS} placeholder="Cari event" /></Toolbar>
      </PageHeader>
      <DataTable<PhotoEvent> label="Daftar event" rows={rows} getId={(e) => e.id} activeId={sel} onRowClick={(e) => q.set({ id: e.id })} initialSort={{ id: "start", dir: "desc" }}
        columns={[
          { id: "name", header: "Event", cell: (e) => <span className="font-medium">{e.name}</span>, sort: (e) => e.name, hideable: false },
          { id: "type", header: "Jenis", cell: (e) => e.type },
          { id: "loc", header: "Lokasi", cell: (e) => <LocationCell locationId={e.locationId} /> },
          { id: "start", header: "Periode", cell: (e) => <span className="tabular">{dateLabel(e.start + "T05:00:00Z")} – {dateLabel(e.end + "T05:00:00Z")}</span>, sort: (e) => e.start },
          { id: "cap", header: "Kapasitas/hari", align: "right", cell: (e) => num(e.capacityPerDay) },
          { id: "bk", header: "Booking", align: "right", cell: (e) => num(stats.get(e.id)!.total), sort: (e) => stats.get(e.id)!.total },
          { id: "un", header: "Tanpa fotografer", align: "right", cell: (e) => { const n = stats.get(e.id)!.un; return n ? <span className="font-medium text-danger-fg">{n}</span> : "0"; } },
          { id: "st", header: "Status", cell: (e) => <StatusBadge tone={tone[e.status]}>{e.status}</StatusBadge>, sort: (e) => e.status },
          { id: "ed", header: "", hideable: false, cell: (e) => <Button size="sm" variant="ghost" onClick={() => setEdit({ ...e })}><Pencil />Ubah</Button> },
        ]} />
      {ev ? (
        <Section title={ev.name} description={`${ix.loc.get(ev.locationId)!.name} · ${ev.packageIds.length} paket khusus`} actions={<Button variant="ghost" onClick={() => q.set({ id: null })}>Tutup detail</Button>}>
          <div className="flex flex-wrap gap-2">
            {(() => { const days: string[] = []; for (let d = Date.parse(ev.start + "T05:00:00Z"); d <= Date.parse(ev.end + "T05:00:00Z"); d += 86_400_000) days.push(new Date(d).toISOString().slice(0, 10)); const tz = ix.region.get(ix.loc.get(ev.locationId)!.regionId)!.tz; return days.map((d) => { const n = stats.get(ev.id)!.rows.filter((b) => !b.exception && ymdIn(b.start, tz) === d).length; const pctv = n / ev.capacityPerDay; return (
              <div key={d} className="w-40 rounded-lg border border-line px-3 py-2"><div className="text-xs text-ink-muted">{dateLabel(d + "T05:00:00Z")}</div><div className="tabular text-lg font-semibold">{n}<span className="text-xs font-normal text-ink-muted"> / {ev.capacityPerDay}</span></div><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sunken"><div className={cn("h-full rounded-full", pctv > 0.9 ? "bg-danger-fg" : "bg-accent")} style={{ width: `${Math.min(100, pctv * 100)}%` }} /></div></div>
            ); }); })()}
          </div>
          <BookingTable rows={stats.get(ev.id)!.rows} label={`Booking ${ev.name}`} cols={["id", "customer", "package", "session", "photographer", "status", "payment"]} exportName={`event-${ev.id}`} />
        </Section>
      ) : <p className="text-sm text-ink-muted">Pilih event untuk melihat utilisasi harian dan daftar booking.</p>}
      {edit ? <EventDialog ev={edit} onClose={() => setEdit(null)} /> : null}
    </Page>
  );
}

function EventDialog({ ev, onClose }: { ev: PhotoEvent; onClose: () => void }) {
  const { db } = useDB();
  const [f, setF] = React.useState(ev);
  const save = () => { const r = saveEvent(f); r.ok ? (toast.success(r.message), onClose()) : toast.error(r.message); };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md" title={db.events.some((e) => e.id === ev.id) ? "Ubah event" : "Event baru"} footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button variant="primary" onClick={save}>Simpan</Button></>}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nama event" className="col-span-2" required>{(p) => <Input {...p} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
          <Field label="Jenis">{(p) => <Combobox {...p} value={f.type} onChange={(v) => setF({ ...f, type: v })} options={["Wisuda", "Corporate", "Festival", "Lainnya"].map((x) => ({ value: x, label: x }))} />}</Field>
          <Field label="Lokasi">{(p) => <Combobox {...p} value={f.locationId} onChange={(v) => setF({ ...f, locationId: v })} options={db.locations.map((l) => ({ value: l.id, label: l.name, group: db.regions.find((r) => r.id === l.regionId)!.city }))} />}</Field>
          <Field label="Mulai">{(p) => <Input {...p} type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />}</Field>
          <Field label="Selesai">{(p) => <Input {...p} type="date" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} />}</Field>
          <Field label="Kapasitas per hari">{(p) => <Input {...p} inputMode="numeric" value={f.capacityPerDay} onChange={(e) => setF({ ...f, capacityPerDay: Number(e.target.value.replace(/\D/g, "")) || 0 })} />}</Field>
          <Field label="Status">{(p) => <Combobox {...p} value={f.status} onChange={(v) => setF({ ...f, status: v as EventStatus })} options={(["Draft", "Dibuka", "Berlangsung", "Selesai"] as const).map((x) => ({ value: x, label: x }))} />}</Field>
          <Field label="Paket khusus event" className="col-span-2">{(p) => <Combobox {...p} multiple value={f.packageIds} onChange={(v) => setF({ ...f, packageIds: v })} options={db.packages.map((x) => ({ value: x.id, label: x.name, hint: x.service }))} />}</Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
