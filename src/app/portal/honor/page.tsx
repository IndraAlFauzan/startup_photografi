"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Printer, ShieldCheck } from "lucide-react";
import { Card, CardHead, Empty, PageTitle } from "@/components/portal/kit";
import { usePortal } from "@/components/portal/portal-context";
import { useMine } from "@/components/portal/use-mine";
import { ViewChips } from "@/components/app/views";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Input } from "@/components/ui/field";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { StatusOf, StatusBadge } from "@/components/ui/status-badge";
import { useDB } from "@/data/store";
import { flUpdateBank } from "@/data/actions";
import { earningEligible } from "@/domain/rules";
import { earningMeta } from "@/lib/status";
import type { EarningStatus, PayoutBatch } from "@/domain/types";
import { dateLabel, rupiah } from "@/lib/format";

export default function PortalHonor() {
  const { fid } = usePortal();
  const { db, ix } = useDB();
  const m = useMine(fid);
  const f = ix.fl.get(fid)!;
  const [v, setV] = React.useState<EarningStatus | "all">("eligible");
  const [slip, setSlip] = React.useState<{ batch: PayoutBatch; item: PayoutBatch["items"][number] } | null>(null);
  const sum = (s: EarningStatus) => m.earnings.filter((e) => e.status === s).reduce((a, e) => a + e.amount + e.adjustment, 0);
  const list = m.earnings.filter((e) => v === "all" || e.status === v);
  const p = db.settings.payment;
  return (
    <div className="flex flex-col gap-4">
      <PageTitle title="Honor & rekening" sub={`Honor memakai tarif yang disepakati saat Anda menerima pekerjaan. Siap dibayar bila ${[p.earningRequiresDelivered && "foto sudah dikirim ke pelanggan", p.earningRequiresPaid && "pelanggan sudah lunas"].filter(Boolean).join(" dan ") || "pekerjaan selesai"}. Payout ${p.payoutSchedule.toLowerCase()}.`} />
      <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0 md:grid-cols-4">
        {(["pending", "eligible", "in_batch", "paid"] as const).map((s) => <button key={s} type="button" onClick={() => setV(s)} className="flex min-w-0 flex-col items-start gap-1 rounded-xl border border-line bg-surface px-4 py-3 text-left hover:border-line-strong"><StatusOf meta={earningMeta[s]} /><span className="tabular text-lg font-semibold">{rupiah(sum(s))}</span></button>)}
      </div>
      <div className="grid gap-4 [&>*]:min-w-0 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHead title="Rincian honor" />
          <div className="px-4 pb-2"><ViewChips value={v} onChange={setV} views={[{ id: "eligible", label: "Siap dibayar" }, { id: "pending", label: "Belum memenuhi syarat" }, { id: "in_batch", label: "Diproses" }, { id: "failed", label: "Gagal", tone: "danger", count: m.earnings.filter((e) => e.status === "failed").length }, { id: "paid", label: "Dibayar" }, { id: "all", label: "Semua" }]} /></div>
          {list.length ? <ul>{list.map((e) => { const b = ix.booking.get(e.bookingId)!; const why = e.status === "pending" ? earningEligible(db, ix, e.bookingId) : null; return (
            <li key={e.id} className="flex items-start gap-3 border-t border-line px-4 py-3 text-sm">
              <div className="min-w-0 flex-1"><Link href={`/portal/pekerjaan/${b.id}`} className="font-medium hover:underline">{ix.pkg.get(b.packageId)!.name}</Link><div className="text-xs text-ink-muted">{b.id} · {dateLabel(b.start)} · {e.kind}</div>{e.adjustment ? <div className="text-xs text-ink-muted">Penyesuaian {rupiah(e.adjustment)}: {e.adjustmentNote}</div> : null}{why && !why.ok ? <div className="text-xs text-ink-muted">Menunggu: {why.reason.toLowerCase()}</div> : null}</div>
              <div className="flex shrink-0 flex-col items-end gap-1"><span className="tabular font-semibold">{rupiah(e.amount + e.adjustment)}</span><StatusOf meta={earningMeta[e.status]} /></div>
            </li>
          ); })}</ul> : <Empty>Tidak ada honor di tampilan ini.</Empty>}
        </Card>
        <div className="flex flex-col gap-4">
          <BankCard fid={fid} />
          <Card>
            <CardHead title="Riwayat transfer" />
            {m.payouts.length ? <ul>{m.payouts.slice().reverse().map(({ batch, item }) => (
              <li key={batch.id} className="flex items-center gap-3 border-t border-line px-4 py-2.5 text-sm">
                <div className="min-w-0 flex-1"><div className="font-medium">{dateLabel(batch.createdAt)}</div><div className="text-xs text-ink-muted">{item.earningIds.length} pekerjaan · {batch.id}</div>{item.reason ? <div className="text-xs text-danger-fg">{item.reason}</div> : null}</div>
                <div className="flex flex-col items-end gap-1"><span className="tabular font-semibold">{rupiah(item.total)}</span>{item.status === "paid" ? <StatusBadge tone="success">Ditransfer</StatusBadge> : item.status === "failed" ? <StatusBadge tone="danger">Gagal</StatusBadge> : <StatusBadge tone="warning">Diproses</StatusBadge>}</div>
                {item.status === "paid" ? <Button size="sm" variant="ghost" onClick={() => setSlip({ batch, item })}>Slip</Button> : null}
              </li>
            ))}</ul> : <Empty>Belum ada transfer honor.</Empty>}
          </Card>
        </div>
      </div>
      {slip ? (
        <Dialog open onOpenChange={(o) => !o && setSlip(null)}>
          <DialogContent size="md" title="Slip honor" footer={<Button onClick={() => window.print()}><Printer />Cetak</Button>}>
            <div className="flex flex-col gap-3 text-sm">
              <div className="flex justify-between"><div><div className="font-semibold">{db.settings.business.name}</div><div className="text-xs text-ink-muted">{slip.batch.id} · {dateLabel(slip.batch.createdAt)}</div></div><div className="text-right"><div className="font-medium">{f.name}</div><div className="text-xs text-ink-muted">{f.bank.name} •••• {f.bank.last4}</div></div></div>
              <table className="w-full"><tbody>{slip.item.earningIds.map((id) => { const e = db.earnings.find((x) => x.id === id)!; return <tr key={id} className="border-b border-line"><td className="py-1.5">{e.bookingId} · {e.kind}</td><td className="tabular py-1.5 text-right">{rupiah(e.amount + e.adjustment)}</td></tr>; })}
                <tr><td className="py-1.5 font-semibold">Total ditransfer</td><td className="tabular py-1.5 text-right font-semibold">{rupiah(slip.item.total)}</td></tr></tbody></table>
              <p className="text-xs text-ink-muted">Referensi transfer: <span className="font-mono">{slip.item.ref}</span> (gateway simulasi — bukan transfer sungguhan).</p>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}

function BankCard({ fid }: { fid: string }) {
  const { ix } = useDB();
  const f = ix.fl.get(fid)!;
  const [edit, setEdit] = React.useState(false);
  const [b, setB] = React.useState({ name: f.bank.name, last4: f.bank.last4, holder: f.bank.holder });
  React.useEffect(() => setB({ name: f.bank.name, last4: f.bank.last4, holder: f.bank.holder }), [f]);
  return (
    <Card>
      <CardHead title="Rekening tujuan" action={!edit ? <Button size="sm" variant="ghost" onClick={() => setEdit(true)}>Ganti</Button> : null} />
      {!edit ? (
        <div className="flex items-center gap-3 px-4 pb-4 text-sm"><div className="flex-1"><div className="font-medium">{f.bank.name} •••• {f.bank.last4}</div><div className="text-xs text-ink-muted">a.n. {f.bank.holder}</div></div>{f.bank.verified ? <StatusBadge tone="success"><ShieldCheck className="size-3" />Terverifikasi</StatusBadge> : <StatusBadge tone="warning">Menunggu verifikasi</StatusBadge>}</div>
      ) : (
        <div className="grid grid-cols-2 gap-3 px-4 pb-4">
          <label className="text-sm">Bank<Combobox className="mt-1 w-full" value={b.name} onChange={(v) => setB({ ...b, name: v })} options={["BCA", "Mandiri", "BRI", "BNI", "BSI", "CIMB Niaga", "Permata", "Jago", "SeaBank"].map((x) => ({ value: x, label: x }))} /></label>
          <label className="text-sm">4 digit terakhir<Input className="mt-1" inputMode="numeric" maxLength={4} value={b.last4} onChange={(e) => setB({ ...b, last4: e.target.value.replace(/\D/g, "") })} /></label>
          <label className="col-span-2 text-sm">Nama pemilik rekening<Input className="mt-1" value={b.holder} onChange={(e) => setB({ ...b, holder: e.target.value })} /></label>
          <p className="col-span-2 text-xs text-ink-muted">Nomor lengkap dikirim terpisah ke admin untuk verifikasi; dashboard hanya menyimpan 4 digit terakhir. Payout ditahan sampai rekening baru diverifikasi.</p>
          <div className="col-span-2 flex gap-2"><Button variant="primary" onClick={() => { const r = flUpdateBank(fid, b); if (r.ok) { toast.success(r.message); setEdit(false); } else toast.error(r.message); }}>Simpan</Button><Button variant="ghost" onClick={() => setEdit(false)}>Batal</Button></div>
        </div>
      )}
    </Card>
  );
}
