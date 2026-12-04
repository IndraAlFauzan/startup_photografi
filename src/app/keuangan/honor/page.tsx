"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Banknote, SlidersHorizontal } from "lucide-react";
import { Page, PageHeader, Toolbar, SearchInput, StatStrip } from "@/components/app/page";
import { BookingRef, SimTag } from "@/components/app/bits";
import { ViewChips, BulkBar } from "@/components/app/views";
import { BulkDialog } from "@/components/app/bulk-dialog";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { StatusOf } from "@/components/ui/status-badge";
import { useDB } from "@/data/store";
import { adjustEarning, payoutCheck, createPayoutBatch } from "@/data/actions";
import { earningEligible } from "@/domain/rules";
import { useQuery, useQueryText } from "@/lib/query";
import { earningMeta } from "@/lib/status";
import type { Earning, EarningStatus } from "@/domain/types";
import { rupiah } from "@/lib/format";

export default function Honor() {
  const { db, ix } = useDB();
  const q = useQuery();
  const view = q.get("view", "eligible") as EarningStatus | "all";
  const [text, setText] = useQueryText("q");
  const [sel, setSel] = React.useState<Set<string>>(new Set());
  const [pay, setPay] = React.useState(false);
  const [adj, setAdj] = React.useState<Earning | null>(null);
  const sl = (q.get("q") || "").toLowerCase();
  const rows = db.earnings.filter((e) => e.amount + e.adjustment !== 0 || e.status !== "pending").filter((e) => (view === "all" || e.status === view) && (!sl || e.bookingId.toLowerCase().includes(sl) || ix.fl.get(e.freelancerId)!.name.toLowerCase().includes(sl)));
  const sum = (s: EarningStatus) => db.earnings.filter((e) => e.status === s).reduce((a, e) => a + e.amount + e.adjustment, 0);
  const p = db.settings.payment;
  return (
    <Page>
      <PageHeader title="Honor Freelancer" description="Honor memakai snapshot tarif saat penugasan diterima. Honor siap dibayar bila syarat tenant terpenuhi; pembayaran lewat Batch Payout." actions={<SimTag />}>
        <Callout tone="info" title="Syarat honor siap dibayar">{[p.earningRequiresDelivered && "foto sudah dikirim ke pelanggan", p.earningRequiresPaid && "pelanggan sudah lunas"].filter(Boolean).join(" dan ") || "tidak ada syarat tambahan"}. <Link href="/pengaturan/pembayaran" className="font-medium underline">Ubah di Pengaturan Pembayaran</Link></Callout>
        <StatStrip items={[{ label: "Belum memenuhi syarat", value: rupiah(sum("pending")), onClick: () => q.set({ view: "pending" }) }, { label: "Siap dibayar", value: rupiah(sum("eligible")), onClick: () => q.set({ view: null }) }, { label: "Sedang diproses", value: rupiah(sum("in_batch")), onClick: () => q.set({ view: "in_batch" }) }, { label: "Payout gagal", value: rupiah(sum("failed")), tone: sum("failed") ? "danger" : undefined, onClick: () => q.set({ view: "failed" }) }]} />
        <ViewChips value={view} onChange={(v) => q.set({ view: v === "eligible" ? null : v })} views={[{ id: "eligible", label: "Siap dibayar", count: db.earnings.filter((e) => e.status === "eligible").length }, { id: "pending", label: "Belum memenuhi syarat", count: db.earnings.filter((e) => e.status === "pending" && e.amount).length }, { id: "in_batch", label: "Diproses", count: db.earnings.filter((e) => e.status === "in_batch").length }, { id: "failed", label: "Gagal", count: db.earnings.filter((e) => e.status === "failed").length, tone: "danger" }, { id: "paid", label: "Dibayar", count: db.earnings.filter((e) => e.status === "paid").length }, { id: "all", label: "Semua" }]} />
        <Toolbar><SearchInput value={text} onChange={setText} placeholder="Cari booking atau freelancer" /></Toolbar>
      </PageHeader>
      <BulkBar count={sel.size} onClear={() => setSel(new Set())}><Button size="sm" variant="primary" onClick={() => setPay(true)}><Banknote />Buat batch payout</Button></BulkBar>
      <DataTable<Earning> label="Honor" rows={rows} getId={(e) => e.id} selection={sel} onSelectionChange={setSel} initialSort={{ id: "f", dir: "asc" }} storageKey="honor"
        columns={[
          { id: "f", header: "Freelancer", cell: (e) => <span className="block"><span className="block font-medium">{ix.fl.get(e.freelancerId)!.name}</span><span className="text-xs text-ink-muted">{ix.fl.get(e.freelancerId)!.bank.verified ? `${ix.fl.get(e.freelancerId)!.bank.name} •••• ${ix.fl.get(e.freelancerId)!.bank.last4}` : "rekening belum verifikasi"}</span></span>, sort: (e) => ix.fl.get(e.freelancerId)!.name, hideable: false },
          { id: "bk", header: "Booking", cell: (e) => <BookingRef id={e.bookingId} />, sort: (e) => e.bookingId },
          { id: "k", header: "Komponen", cell: (e) => e.kind },
          { id: "a", header: "Snapshot fee", align: "right", cell: (e) => rupiah(e.amount), sort: (e) => e.amount },
          { id: "adj", header: "Penyesuaian", align: "right", cell: (e) => (e.adjustment ? <span title={e.adjustmentNote}>{rupiah(e.adjustment)}</span> : "—") },
          { id: "tot", header: "Total", align: "right", cell: (e) => <b className="font-semibold">{rupiah(e.amount + e.adjustment)}</b>, sort: (e) => e.amount + e.adjustment },
          { id: "st", header: "Status", cell: (e) => <span className="flex flex-col gap-0.5"><StatusOf meta={earningMeta[e.status]} />{e.status === "pending" ? <span className="text-2xs text-ink-muted">{(() => { const c = earningEligible(db, ix, e.bookingId); return c.ok ? "Menunggu sinkron status" : c.reason; })()}</span> : e.batchId ? <span className="font-mono text-2xs text-ink-muted">{e.batchId}</span> : null}</span> },
          { id: "act", header: "", hideable: false, cell: (e) => (e.status === "pending" || e.status === "eligible" || e.status === "failed" ? <Button size="sm" variant="ghost" onClick={() => setAdj(e)}><SlidersHorizontal />Sesuaikan</Button> : null) },
        ]} />
      <BulkDialog open={pay} onOpenChange={(o) => { setPay(o); if (!o) setSel(new Set()); }} title="Buat batch payout" description="Honor dikelompokkan per freelancer. Transfer diproses lewat gateway simulasi; status “Dibayar” hanya setelah gateway mengonfirmasi." confirmLabel="Proses payout" deps={[Array.from(sel).join()]}
        check={() => payoutCheck(Array.from(sel))}
        apply={(v) => { const r = createPayoutBatch(v); return r.ok ? { done: v, failed: [] } : { done: [], failed: v.map((id) => ({ id, reason: r.message })) }; }} />
      {adj ? <AdjustDialog e={adj} onClose={() => setAdj(null)} /> : null}
    </Page>
  );
}

function AdjustDialog({ e, onClose }: { e: Earning; onClose: () => void }) {
  const [v, setV] = React.useState("");
  const [note, setNote] = React.useState("");
  const n = Number(v.replace(/[^\d-]/g, ""));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Penyesuaian honor · ${e.bookingId}`} description={`Snapshot ${rupiah(e.amount)}${e.adjustment ? `, penyesuaian saat ini ${rupiah(e.adjustment)}` : ""}. Gunakan angka negatif untuk potongan.`}
        footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button variant="primary" disabled={!n} onClick={() => { const r = adjustEarning(e.id, n, note); r.ok ? (toast.success(r.message), onClose()) : toast.error(r.message); }}>Simpan</Button></>}>
        <div className="flex flex-col gap-3">
          <Field label="Nominal penyesuaian (Rp)" hint="Mis. 50000 untuk transport tambahan, -25000 untuk potongan">{(p) => <Input {...p} value={v} onChange={(x) => setV(x.target.value)} />}</Field>
          <Field label="Alasan" required>{(p) => <Input {...p} value={note} onChange={(x) => setNote(x.target.value)} />}</Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
