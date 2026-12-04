"use client";
import * as React from "react";
import { toast } from "sonner";
import { Check, X, ImageIcon } from "lucide-react";
import { Page, PageHeader } from "@/components/app/page";
import { BookingRef, SimTag } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Callout } from "@/components/ui/callout";
import { useDB, useNow } from "@/data/store";
import { verifyProof } from "@/data/actions";
import { outstanding } from "@/domain/rules";
import { dateTime, rupiah, relative } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function Verifikasi() {
  const { db, ix } = useDB();
  const t = useNow();
  const queue = db.transactions.filter((x) => x.status === "processing").sort((a, b) => a.at.localeCompare(b.at));
  const [cur, setCur] = React.useState<string | null>(null);
  const tx = queue.find((x) => x.id === cur) ?? queue[0];
  const [note, setNote] = React.useState("");
  React.useEffect(() => setNote(""), [tx?.id]);
  const done = db.transactions.filter((x) => x.manual && (x.proof.status === "accepted" || x.proof.status === "rejected")).length;
  const act = (ok: boolean) => { if (!tx) return; const r = verifyProof(tx.id, ok, note); r.ok ? toast.success(r.message) : toast.error(r.message); };
  return (
    <Page>
      <PageHeader title="Verifikasi Pembayaran" description="Bukti transfer manual yang menunggu dicek. Cocokkan nominal, nama pengirim, dan tanggal dengan mutasi rekening sebelum menerima. Booking otomatis lunas bila sisa tagihan tertutup." actions={<SimTag />} />
      {queue.length === 0 ? <Callout tone="success" title="Tidak ada bukti yang menunggu">{done} bukti sudah diproses sebelumnya.</Callout> : (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <ul className="flex max-h-[70vh] flex-col overflow-y-auto rounded-lg border border-line" aria-label="Antrean verifikasi">
            {queue.map((x) => { const b = ix.booking.get(x.bookingId)!; return (
              <li key={x.id}><button type="button" onClick={() => setCur(x.id)} aria-current={x.id === tx?.id || undefined} className={cn("flex w-full flex-col gap-0.5 border-b border-line px-4 py-2.5 text-left text-sm hover:bg-sunken", x.id === tx?.id && "bg-info-bg hover:bg-info-bg")}>
                <span className="flex items-center gap-2"><span className="font-mono text-xs font-medium">{x.bookingId}</span><span className="tabular ml-auto font-medium">{rupiah(x.amount)}</span></span>
                <span className="truncate">{ix.customer.get(b.customerId)!.name}</span><span className="text-xs text-ink-muted">diunggah {relative(x.at, t)}</span>
              </button></li>
            ); })}
          </ul>
          {tx ? (() => { const b = ix.booking.get(tx.bookingId)!; const rest = outstanding(ix, b); const match = tx.amount === rest; return (
            <div className="flex flex-col gap-4 rounded-lg border border-line p-5">
              <div className="flex flex-wrap items-center gap-2"><BookingRef id={b.id} /><span className="font-medium">{ix.customer.get(b.customerId)!.name}</span><span className="text-sm text-ink-muted">· {ix.pkg.get(b.packageId)!.name}</span></div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="grid aspect-[3/4] max-h-[380px] place-items-center rounded-md border border-dashed border-line-strong bg-sunken text-center text-sm text-ink-muted"><span><ImageIcon className="mx-auto mb-2 size-6" />{tx.proof.file}<br /><span className="text-xs">Pratinjau file simulasi — di produksi diambil dari 01. Bukti Pembayaran (hanya admin)</span></span></div>
                <dl className="grid grid-cols-[140px_1fr] content-start gap-y-2 text-sm">
                  <dt className="text-ink-muted">Nominal di bukti</dt><dd className="tabular font-semibold">{rupiah(tx.amount)}</dd>
                  <dt className="text-ink-muted">Sisa tagihan</dt><dd className="tabular">{rupiah(rest)}</dd>
                  <dt className="text-ink-muted">Kecocokan</dt><dd className={match ? "font-medium text-success-fg" : "font-medium text-warning-fg"}>{match ? "Nominal sama dengan sisa" : tx.amount < rest ? "Kurang dari sisa — jadi pembayaran sebagian" : "Lebih dari sisa"}</dd>
                  <dt className="text-ink-muted">Metode</dt><dd>{tx.method}</dd>
                  <dt className="text-ink-muted">Diunggah</dt><dd className="tabular">{dateTime(tx.at)} WIB</dd>
                  <dt className="text-ink-muted">Tenggat pelunasan</dt><dd className="tabular">{dateTime(b.finalDue)} WIB</dd>
                  <dt className="text-ink-muted">Sesi</dt><dd className="tabular">{dateTime(b.start, ix.region.get(ix.loc.get(b.locationId)!.regionId)!.tz)}</dd>
                </dl>
              </div>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Catatan (wajib bila ditolak, mis. nama pengirim tidak sesuai)" aria-label="Catatan verifikasi" />
              <div className="flex gap-2"><Button variant="primary" onClick={() => act(true)}><Check />Terima pembayaran</Button><Button onClick={() => act(false)}><X />Tolak bukti</Button></div>
            </div>
          ); })() : null}
        </div>
      )}
    </Page>
  );
}
