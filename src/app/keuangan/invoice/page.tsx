"use client";
import * as React from "react";
import { toast } from "sonner";
import { Printer, Send } from "lucide-react";
import { Page, PageHeader, Toolbar, SearchInput } from "@/components/app/page";
import { BookingRef } from "@/components/app/bits";
import { Sheet } from "@/components/app/sheet";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { StatusOf } from "@/components/ui/status-badge";
import { useDB } from "@/data/store";
import { resendInvoice } from "@/data/actions";
import { useQuery, useQueryText } from "@/lib/query";
import { outstanding, paidAmount } from "@/domain/rules";
import { paymentMeta } from "@/lib/status";
import type { Invoice } from "@/domain/types";
import { dateLabel, dateTime, rupiah } from "@/lib/format";

export default function InvoicePage() {
  const { db, ix } = useDB();
  const q = useQuery();
  const [text, setText] = useQueryText("q");
  const sl = (q.get("q") || "").toLowerCase();
  const id = q.get("id");
  const rows = db.invoices.filter((i) => !sl || i.id.toLowerCase().includes(sl) || i.bookingId.toLowerCase().includes(sl) || ix.customer.get(ix.booking.get(i.bookingId)?.customerId ?? "")?.name.toLowerCase().includes(sl));
  const inv = id ? db.invoices.find((i) => i.bookingId === id || i.id === id) : undefined;
  return (
    <Page>
      <PageHeader title="Invoice" description="Invoice adalah snapshot saat booking dibuat: harga, add-on, dan promo tidak berubah walau katalog diubah. Status bayar dihitung dari transaksi.">
        <Toolbar><SearchInput value={text} onChange={setText} placeholder="Cari invoice, booking, atau pelanggan" /></Toolbar>
      </PageHeader>
      <DataTable<Invoice> label="Invoice" rows={rows} getId={(i) => i.id} onRowClick={(i) => q.set({ id: i.bookingId })} activeId={inv?.id} initialSort={{ id: "at", dir: "desc" }}
        columns={[
          { id: "id", header: "Invoice", cell: (i) => <span className="font-mono text-xs font-medium">{i.id}</span>, sort: (i) => i.id, hideable: false },
          { id: "bk", header: "Booking", cell: (i) => <BookingRef id={i.bookingId} /> },
          { id: "c", header: "Pelanggan", cell: (i) => ix.customer.get(ix.booking.get(i.bookingId)!.customerId)!.name },
          { id: "at", header: "Terbit", cell: (i) => dateLabel(i.issuedAt), sort: (i) => i.issuedAt },
          { id: "tot", header: "Total", align: "right", cell: (i) => rupiah(ix.booking.get(i.bookingId)!.price.total), sort: (i) => ix.booking.get(i.bookingId)!.price.total },
          { id: "rest", header: "Sisa", align: "right", cell: (i) => { const r = outstanding(ix, ix.booking.get(i.bookingId)!); return r ? rupiah(r) : "—"; } },
          { id: "st", header: "Status", cell: (i) => <StatusOf meta={paymentMeta[ix.booking.get(i.bookingId)!.payment]} /> },
          { id: "via", header: "Dikirim via", cell: (i) => <span className="text-ink-muted">{i.sentVia.join(", ")}</span> },
        ]} />
      {inv ? <InvoiceSheet inv={inv} onClose={() => q.set({ id: null })} /> : null}
    </Page>
  );
}

function InvoiceSheet({ inv, onClose }: { inv: Invoice; onClose: () => void }) {
  const { db, ix } = useDB();
  const b = ix.booking.get(inv.bookingId)!;
  const c = ix.customer.get(b.customerId)!;
  const l = ix.loc.get(b.locationId)!;
  const tz = ix.region.get(l.regionId)!.tz;
  const biz = db.settings.business;
  const txs = (ix.txByBooking.get(b.id) ?? []).filter((x) => x.status === "success" || x.status === "refunded");
  const send = (via: "WhatsApp" | "Email") => { const r = resendInvoice(b.id, via); r.ok ? toast.success(r.message) : toast.error(r.message); };
  return (
    <Sheet open onClose={onClose} title={inv.id} sub={`${b.id} · ${c.name}`} width={680} actions={<><Button size="sm" onClick={() => send("WhatsApp")}><Send />WhatsApp</Button><Button size="sm" onClick={() => send("Email")}><Send />Email</Button><Button size="sm" onClick={() => window.print()}><Printer />Cetak</Button></>}>
      <article id="invoice-print" className="flex flex-col gap-5 rounded-lg border border-line p-6 text-sm">
        <header className="flex justify-between gap-4"><div><div className="text-md font-semibold">{biz.name}</div><div className="text-xs text-ink-muted">{biz.legalName}<br />{biz.address}<br />{biz.phone} · {biz.email}</div></div><div className="text-right"><div className="text-lg font-semibold">INVOICE</div><div className="font-mono text-xs">{inv.id}</div><div className="text-xs text-ink-muted">Terbit {dateLabel(inv.issuedAt)} · Jatuh tempo {dateLabel(inv.dueAt)}</div></div></header>
        <div className="grid grid-cols-2 gap-4"><div><div className="text-xs text-ink-muted">Ditagihkan kepada</div><div className="font-medium">{c.name}</div><div className="text-xs">{c.phone}<br />{c.email}</div></div><div><div className="text-xs text-ink-muted">Sesi</div><div className="font-medium">{l.name}</div><div className="text-xs">{dateTime(b.start, tz)} ({b.durationMin} menit)</div></div></div>
        <table className="w-full text-sm"><thead><tr className="border-b border-line text-left text-xs text-ink-muted"><th className="py-1.5 font-medium">Deskripsi</th><th className="py-1.5 text-right font-medium">Jumlah</th></tr></thead>
          <tbody>
            <tr className="border-b border-line"><td className="py-1.5">{ix.pkg.get(b.packageId)!.name} — {l.name}</td><td className="tabular py-1.5 text-right">{rupiah(b.price.base)}</td></tr>
            {b.price.addOns.map((a) => <tr key={a.id} className="border-b border-line"><td className="py-1.5">{a.name}</td><td className="tabular py-1.5 text-right">{rupiah(a.price)}</td></tr>)}
            {b.price.discount ? <tr className="border-b border-line"><td className="py-1.5">Promo {b.price.promoCode}</td><td className="tabular py-1.5 text-right">{rupiah(-b.price.discount)}</td></tr> : null}
            <tr><td className="py-1.5 font-semibold">Total</td><td className="tabular py-1.5 text-right font-semibold">{rupiah(b.price.total)}</td></tr>
            {txs.map((x) => <tr key={x.id} className="text-ink-muted"><td className="py-1">{x.amount < 0 ? "Refund" : "Dibayar"} {dateLabel(x.at)} · {x.method}</td><td className="tabular py-1 text-right">{rupiah(-x.amount)}</td></tr>)}
            <tr className="border-t border-line"><td className="py-1.5 font-semibold">Sisa tagihan</td><td className="tabular py-1.5 text-right font-semibold">{rupiah(b.price.total - paidAmount(ix, b.id))}</td></tr>
          </tbody></table>
        <footer className="text-xs text-ink-muted">{db.settings.booking.cancellation} {db.settings.payment.refundPolicy}</footer>
      </article>
    </Sheet>
  );
}
