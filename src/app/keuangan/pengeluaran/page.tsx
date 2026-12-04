"use client";
import * as React from "react";
import { toast } from "sonner";
import { Plus, Check, Trash2, Pencil } from "lucide-react";
import { Page, PageHeader, Toolbar, StatStrip } from "@/components/app/page";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { StatusBadge } from "@/components/ui/status-badge";
import { Callout } from "@/components/ui/callout";
import { useDB, useNow } from "@/data/store";
import { saveExpense, approveExpense, deleteExpense } from "@/data/actions";
import { useQuery } from "@/lib/query";
import type { Expense, ExpenseCategory } from "@/domain/types";
import { dateLabel, rupiah, ymdIn } from "@/lib/format";

const CATS: ExpenseCategory[] = ["Transportasi", "Biaya lokasi", "Peralatan", "Akomodasi", "Freelancer tambahan", "Operasional lainnya"];

export default function Pengeluaran() {
  const { db, ix } = useDB();
  const t = useNow();
  const q = useQuery();
  const cat = q.getList("cat");
  const [edit, setEdit] = React.useState<Expense | null>(null);
  const rows = db.expenses.filter((e) => !cat.length || cat.includes(e.category));
  const m30 = db.expenses.filter((e) => e.status === "Disetujui" && Date.parse(e.date) > t - 30 * 86_400_000);
  return (
    <Page>
      <PageHeader title="Pengeluaran" description="Biaya operasional di luar honor freelancer. Honor dicatat di modul Honor — pengeluaran “Freelancer tambahan” untuk booking yang sudah punya honor akan ditolak agar tidak terhitung dua kali."
        actions={<Button variant="primary" onClick={() => setEdit({ id: "", date: new Date(t).toISOString(), category: "Transportasi", amount: 0, note: "", status: "Draft" })}><Plus />Catat pengeluaran</Button>}>
        <StatStrip items={[{ label: "Disetujui 30 hari", value: rupiah(m30.reduce((s, e) => s + e.amount, 0)) }, { label: "Draf menunggu", value: db.expenses.filter((e) => e.status === "Draft").length }, ...CATS.slice(0, 2).map((c) => ({ label: c + " (30 hari)", value: rupiah(m30.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0)) }))]} />
        <Toolbar><Combobox multiple label="Kategori" value={cat} onChange={(v) => q.set({ cat: v })} options={CATS.map((c) => ({ value: c, label: c }))} /></Toolbar>
      </PageHeader>
      <DataTable<Expense> label="Pengeluaran" rows={rows} getId={(e) => e.id} initialSort={{ id: "d", dir: "desc" }}
        columns={[
          { id: "d", header: "Tanggal", cell: (e) => dateLabel(e.date), sort: (e) => e.date, hideable: false },
          { id: "c", header: "Kategori", cell: (e) => e.category, sort: (e) => e.category },
          { id: "n", header: "Keterangan", cell: (e) => <span className="block max-w-[260px] truncate">{e.note}</span> },
          { id: "l", header: "Lokasi / event", cell: (e) => <span className="block max-w-[220px] truncate text-ink-muted">{e.eventId ? ix.event.get(e.eventId)!.name : e.locationId ? ix.loc.get(e.locationId)!.name : "—"}</span> },
          { id: "a", header: "Nominal", align: "right", cell: (e) => rupiah(e.amount), sort: (e) => e.amount },
          { id: "p", header: "Nota", cell: (e) => (e.proof ? <span className="font-mono text-2xs text-ink-muted">{e.proof}</span> : <span className="text-ink-subtle">—</span>) },
          { id: "s", header: "Status", cell: (e) => <StatusBadge tone={e.status === "Disetujui" ? "success" : "neutral"}>{e.status}</StatusBadge> },
          { id: "act", header: "", hideable: false, cell: (e) => e.status === "Draft" ? <span className="flex gap-1"><Button size="sm" onClick={() => { approveExpense(e.id); toast.success("Pengeluaran disetujui"); }}><Check />Setujui</Button><Button size="sm" variant="ghost" onClick={() => setEdit({ ...e })}><Pencil />Ubah</Button><Button size="sm" variant="ghost" onClick={() => { const r = deleteExpense(e.id); r.ok ? toast.success(r.message) : toast.error(r.message); }}><Trash2 />Hapus</Button></span> : null },
        ]} />
      {edit ? <ExpenseDialog e={edit} onClose={() => setEdit(null)} /> : null}
    </Page>
  );
}

function ExpenseDialog({ e, onClose }: { e: Expense; onClose: () => void }) {
  const { db } = useDB();
  const [f, setF] = React.useState(e);
  const [err, setErr] = React.useState<string | null>(null);
  const save = () => { const { id, ...rest } = f; const r = saveExpense(id ? f : rest); r.ok ? (toast.success(r.message), onClose()) : setErr(r.message); };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md" title={e.id ? "Ubah pengeluaran" : "Catat pengeluaran"} footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button variant="primary" onClick={save}>Simpan sebagai draf</Button></>}>
        <div className="grid grid-cols-2 gap-3">
          {err ? <Callout tone="danger" title={err} className="col-span-2" /> : null}
          <Field label="Tanggal">{(p) => <Input {...p} type="date" value={ymdIn(f.date, "Asia/Jakarta")} onChange={(x) => setF({ ...f, date: x.target.value + "T05:00:00Z" })} />}</Field>
          <Field label="Kategori">{(p) => <Combobox {...p} value={f.category} onChange={(v) => setF({ ...f, category: v as ExpenseCategory })} options={CATS.map((c) => ({ value: c, label: c }))} />}</Field>
          <Field label="Nominal (Rp)">{(p) => <Input {...p} inputMode="numeric" value={f.amount || ""} onChange={(x) => setF({ ...f, amount: Number(x.target.value.replace(/\D/g, "")) })} />}</Field>
          <Field label="Booking terkait (opsional)" hint="Mis. BK-7421">{(p) => <Input {...p} value={f.bookingId ?? ""} onChange={(x) => setF({ ...f, bookingId: x.target.value.toUpperCase() || undefined })} />}</Field>
          <Field label="Lokasi">{(p) => <Combobox {...p} value={f.locationId} clearable onChange={(v) => setF({ ...f, locationId: v || undefined })} options={db.locations.map((l) => ({ value: l.id, label: l.name }))} />}</Field>
          <Field label="Event">{(p) => <Combobox {...p} value={f.eventId} clearable onChange={(v) => setF({ ...f, eventId: v || undefined })} options={db.events.map((x) => ({ value: x.id, label: x.name }))} />}</Field>
          <Field label="Keterangan" className="col-span-2" required>{(p) => <Input {...p} value={f.note} onChange={(x) => setF({ ...f, note: x.target.value })} />}</Field>
          <Field label="Nama file nota" className="col-span-2" hint="Unggah file belum tersedia di simulasi; catat nama file dari Drive">{(p) => <Input {...p} value={f.proof ?? ""} onChange={(x) => setF({ ...f, proof: x.target.value || undefined })} />}</Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
