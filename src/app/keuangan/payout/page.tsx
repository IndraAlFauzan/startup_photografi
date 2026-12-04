"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { RotateCcw, Plus } from "lucide-react";
import { Page, PageHeader } from "@/components/app/page";
import { SimTag } from "@/components/app/bits";
import { Sheet } from "@/components/app/sheet";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Callout } from "@/components/ui/callout";
import { useDB } from "@/data/store";
import { retryPayoutItems, verifyBank } from "@/data/actions";
import type { PayoutBatch } from "@/domain/types";
import { dateTime, rupiah } from "@/lib/format";

const bt = { processing: ["Diproses", "warning"], completed: ["Selesai", "success"], partial: ["Sebagian gagal", "danger"] } as const;
const it = { processing: ["Diproses", "warning"], paid: ["Dibayar", "success"], failed: ["Gagal", "danger"] } as const;

export default function Payout() {
  const { db, ix } = useDB();
  const [open, setOpen] = React.useState<string | null>(null);
  const b = open ? db.batches.find((x) => x.id === open) : undefined;
  return (
    <Page>
      <PageHeader title="Batch Payout" description={`Transfer honor ke banyak freelancer sekaligus dari ${db.settings.payment.payoutAccount}. Kegagalan per freelancer tidak membatalkan yang lain; item gagal bisa diproses ulang setelah diperbaiki.`}
        actions={<><SimTag /><Button variant="primary" asChild><Link href="/keuangan/honor"><Plus />Batch baru dari honor siap bayar</Link></Button></>} />
      <Callout tone="warning" title="Tidak ada uang yang dipindahkan">Gateway payout masih adapter simulasi. Status “Dibayar” di sini berasal dari simulator.</Callout>
      <DataTable<PayoutBatch> label="Batch payout" rows={db.batches} getId={(x) => x.id} onRowClick={(x) => setOpen(x.id)} activeId={open} initialSort={{ id: "at", dir: "desc" }}
        columns={[
          { id: "id", header: "Batch", cell: (x) => <span className="font-mono text-xs font-medium">{x.id}</span>, hideable: false },
          { id: "at", header: "Dibuat", cell: (x) => `${dateTime(x.createdAt)} WIB`, sort: (x) => x.createdAt },
          { id: "by", header: "Oleh", cell: (x) => x.createdBy },
          { id: "n", header: "Freelancer", align: "right", cell: (x) => x.items.length },
          { id: "tot", header: "Total", align: "right", cell: (x) => rupiah(x.items.reduce((s, i) => s + i.total, 0)) },
          { id: "fail", header: "Gagal", align: "right", cell: (x) => { const n = x.items.filter((i) => i.status === "failed").length; return n ? <span className="font-medium text-danger-fg">{n}</span> : "0"; } },
          { id: "st", header: "Status", cell: (x) => <StatusBadge tone={bt[x.status][1]}>{bt[x.status][0]}</StatusBadge> },
        ]} />
      {b ? (
        <Sheet open onClose={() => setOpen(null)} title={b.id} sub={`${b.items.length} freelancer · ${rupiah(b.items.reduce((s, i) => s + i.total, 0))}`} width={720}
          actions={b.items.some((i) => i.status === "failed") ? <Button size="sm" variant="primary" onClick={() => { const r = retryPayoutItems(b.id); r.ok ? toast.success(r.message) : toast.error(r.message); }}><RotateCcw />Proses ulang yang gagal</Button> : null}>
          <ul className="overflow-hidden rounded-lg border border-line">
            {b.items.map((i) => { const f = ix.fl.get(i.freelancerId)!; return (
              <li key={i.freelancerId} className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5 text-sm last:border-b-0">
                <span className="min-w-0 flex-1"><span className="block font-medium">{f.name}</span><span className="text-xs text-ink-muted">{f.bank.name} •••• {f.bank.last4} · {i.earningIds.length} honor{i.ref ? ` · ref ${i.ref}` : ""}</span>{i.reason ? <span className="block text-xs text-danger-fg">{i.reason}</span> : null}</span>
                <span className="tabular font-medium">{rupiah(i.total)}</span>
                <StatusBadge tone={it[i.status][1]}>{it[i.status][0]}</StatusBadge>
                {i.status === "failed" && !f.bank.verified ? <Button size="sm" onClick={() => toast.success(verifyBank(f.id).message)}>Verifikasi rekening</Button> : null}
              </li>
            ); })}
          </ul>
        </Sheet>
      ) : null}
    </Page>
  );
}
