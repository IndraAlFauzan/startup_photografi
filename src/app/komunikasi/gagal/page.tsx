"use client";
import * as React from "react";
import { toast } from "sonner";
import { RotateCcw, Phone } from "lucide-react";
import { Page, PageHeader, StatStrip } from "@/components/app/page";
import { BookingRef, SimTag } from "@/components/app/bits";
import { BulkDialog } from "@/components/app/bulk-dialog";
import { BulkBar } from "@/components/app/views";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { useDB, useNow, getDB } from "@/data/store";
import { retryMessages, updatePhone, type BulkCheck } from "@/data/actions";
import type { MessageLog } from "@/domain/types";
import { relative } from "@/lib/format";

const needsFix = (e?: string) => !!e && /tidak terdaftar|memblokir/i.test(e);

export default function Gagal() {
  const { db } = useDB();
  const t = useNow();
  const [sel, setSel] = React.useState<Set<string>>(new Set());
  const [bulk, setBulk] = React.useState(false);
  const [fix, setFix] = React.useState<MessageLog | null>(null);
  const rows = db.messages.filter((m) => m.status === "failed");
  const reasons = Array.from(rows.reduce((m, x) => m.set(x.error ?? "-", (m.get(x.error ?? "-") ?? 0) + 1), new Map<string, number>()).entries());
  const ids = Array.from(sel);
  return (
    <Page>
      <PageHeader title="Pesan Gagal" description="Kirim ulang aman: pesan dengan kunci idempotensi yang sama tidak akan terkirim dua kali. Perbaiki nomor terlebih dulu bila nomor tidak terdaftar." actions={<SimTag />}>
        <StatStrip items={reasons.slice(0, 4).map(([r, n]) => ({ label: r, value: n }))} />
      </PageHeader>
      <BulkBar count={sel.size} onClear={() => setSel(new Set())}><Button size="sm" variant="primary" onClick={() => setBulk(true)}><RotateCcw />Kirim ulang</Button></BulkBar>
      <DataTable<MessageLog> label="Pesan gagal" rows={rows} getId={(m) => m.id} selection={sel} onSelectionChange={setSel} initialSort={{ id: "at", dir: "desc" }}
        empty="Tidak ada pesan gagal."
        columns={[
          { id: "at", header: "Waktu", cell: (m) => relative(m.at, t), sort: (m) => m.at, hideable: false },
          { id: "ev", header: "Event", cell: (m) => m.event },
          { id: "to", header: "Penerima", cell: (m) => <span className="block"><span className="block font-medium">{m.name}</span><span className="tabular text-xs text-ink-muted">{m.phone}</span></span> },
          { id: "bk", header: "Booking", cell: (m) => (m.bookingId ? <BookingRef id={m.bookingId} /> : "—") },
          { id: "err", header: "Penyebab", cell: (m) => <span className="text-danger-fg">{m.error}</span>, sort: (m) => m.error ?? "" },
          { id: "try", header: "Percobaan", align: "right", cell: (m) => m.attempts },
          { id: "act", header: "", hideable: false, cell: (m) => needsFix(m.error) ? <Button size="sm" onClick={() => setFix(m)}><Phone />Perbaiki nomor</Button> : <Button size="sm" onClick={() => { const r = retryMessages([m.id]); r.done.length ? toast.success("Masuk antrean kirim ulang") : toast.error(r.failed[0]!.reason); }}><RotateCcw />Kirim ulang</Button> },
        ]} />
      <BulkDialog open={bulk} onOpenChange={(o) => { setBulk(o); if (!o) setSel(new Set()); }} title="Kirim ulang pesan" confirmLabel="Kirim ulang" deps={[ids.join()]}
        check={(): BulkCheck => { const out: BulkCheck = { valid: [], invalid: [] }; ids.forEach((id) => { const m = getDB().messages.find((x) => x.id === id)!; if (needsFix(m.error)) out.invalid.push({ id, label: `${m.event} → ${m.name}`, reason: "Perbaiki nomor dulu" }); else if (m.status !== "failed") out.invalid.push({ id, label: m.event, reason: "Sudah tidak gagal" }); else out.valid.push({ id, label: `${m.event} → ${m.name}` }); }); return out; }}
        apply={retryMessages} />
      {fix ? <FixPhone m={fix} onClose={() => setFix(null)} /> : null}
    </Page>
  );
}

function FixPhone({ m, onClose }: { m: MessageLog; onClose: () => void }) {
  const [p, setP] = React.useState(m.phone);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Perbaiki nomor ${m.name}`} description="Nomor diperbarui di data pelanggan/freelancer, lalu pesan dikirim ulang." footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button variant="primary" onClick={() => { const r = updatePhone(m.recipient, m.recipientId, p); if (!r.ok) return toast.error(r.message); const x = retryMessages([m.id]); toast.success(x.done.length ? "Nomor diperbarui & pesan dikirim ulang" : r.message); onClose(); }}>Simpan & kirim ulang</Button></>}>
        <Field label="Nomor WhatsApp" hint="Format 08xxxxxxxxxx">{(f) => <Input {...f} value={p} onChange={(e) => setP(e.target.value)} />}</Field>
      </DialogContent>
    </Dialog>
  );
}
