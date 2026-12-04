"use client";
import * as React from "react";
import Link from "next/link";
import { Page, PageHeader, Toolbar, SearchInput, StatStrip } from "@/components/app/page";
import { BookingRef, SimTag } from "@/components/app/bits";
import { ViewChips } from "@/components/app/views";
import { DataTable } from "@/components/ui/data-table";
import { Combobox } from "@/components/ui/combobox";
import { StatusOf } from "@/components/ui/status-badge";
import { Callout } from "@/components/ui/callout";
import { Button } from "@/components/ui/button";
import { useDB, useNow } from "@/data/store";
import { useQuery, useQueryText } from "@/lib/query";
import { txMeta, proofMeta } from "@/lib/status";
import type { Transaction } from "@/domain/types";
import { dateTime, rupiah } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";
import { Download } from "lucide-react";

export default function Transaksi() {
  const { db, ix } = useDB();
  const t = useNow();
  const q = useQuery();
  const view = q.get("view", "all");
  const [text, setText] = useQueryText("q");
  const st = q.getList("status"), mt = q.getList("method"), kd = q.getList("kind");
  const sl = (q.get("q") || "").toLowerCase();
  const rows = db.transactions.filter((x) => (view === "all" ? true : view === "rekonsiliasi" ? x.status === "refunded" || x.bookingId.startsWith("RSV") : view === "manual" ? x.manual : view === "failed" ? x.status === "failed" || x.status === "expired" : x.status === "processing") && (!st.length || st.includes(x.status)) && (!mt.length || mt.includes(x.method)) && (!kd.length || kd.includes(x.kind)) && (!sl || x.id.toLowerCase().includes(sl) || x.bookingId.toLowerCase().includes(sl) || (x.gatewayRef ?? "").includes(sl)));
  const month = db.transactions.filter((x) => (x.status === "success" || x.status === "refunded") && Date.parse(x.at) > t - 30 * 86_400_000);
  const late = db.reservations.filter((r) => r.status === "late_payment");
  return (
    <Page>
      <PageHeader title="Transaksi" description="Pembayaran tercatat terpisah dari booking: satu booking bisa punya DP, pelunasan, refund, dan percobaan yang gagal. Status dari webhook gateway (simulasi) atau verifikasi manual." actions={<SimTag />}>
        <StatStrip items={[{ label: "Masuk 30 hari", value: rupiah(month.filter((x) => x.amount > 0).reduce((s, x) => s + x.amount, 0)) }, { label: "Refund 30 hari", value: rupiah(month.filter((x) => x.amount < 0).reduce((s, x) => s + x.amount, 0)) }, { label: "Menunggu verifikasi", value: db.transactions.filter((x) => x.status === "processing").length, href: "/keuangan/verifikasi", tone: "warning" }, { label: "Perlu rekonsiliasi", value: late.length, href: "/booking?tab=reservasi", tone: late.length ? "danger" : undefined }]} />
        {view === "rekonsiliasi" && late.length ? <Callout tone="warning" title={`${late.length} pembayaran masuk setelah reservasi kedaluwarsa`} action={<Button size="sm" asChild><Link href="/booking?tab=reservasi">Selesaikan di tab Reservasi</Link></Button>}>Dana diterima gateway, tetapi slot tidak dikunci. Jangan dikonfirmasi otomatis.</Callout> : null}
        <ViewChips value={view} onChange={(v) => q.set({ view: v === "all" ? null : v })} views={[{ id: "all", label: "Semua", count: db.transactions.length }, { id: "processing", label: "Menunggu verifikasi", count: db.transactions.filter((x) => x.status === "processing").length, tone: "warning" }, { id: "manual", label: "Transfer manual", count: db.transactions.filter((x) => x.manual).length }, { id: "failed", label: "Gagal / kedaluwarsa", count: db.transactions.filter((x) => x.status === "failed" || x.status === "expired").length }, { id: "rekonsiliasi", label: "Refund & rekonsiliasi", count: db.transactions.filter((x) => x.status === "refunded").length + late.length }]} />
        <Toolbar>
          <SearchInput value={text} onChange={setText} placeholder="Cari ID transaksi, booking, atau ref gateway" />
          <Combobox multiple label="Status" value={st} onChange={(v) => q.set({ status: v })} options={Object.entries(txMeta).map(([k, m]) => ({ value: k, label: m.label }))} />
          <Combobox multiple label="Metode" value={mt} onChange={(v) => q.set({ method: v })} options={["QRIS", "Virtual Account", "Transfer bank", "Manual"].map((m) => ({ value: m, label: m }))} />
          <Combobox multiple label="Jenis" value={kd} onChange={(v) => q.set({ kind: v })} options={[{ value: "DP", label: "DP" }, { value: "FINAL", label: "Pelunasan" }, { value: "FULL", label: "Lunas langsung" }]} />
          <Button variant="ghost" onClick={() => downloadCsv("transaksi.csv", ["ID", "Booking", "Jenis", "Metode", "Nominal", "Waktu (WIB)", "Status", "Ref"], rows.map((x) => [x.id, x.bookingId, x.kind, x.method, x.amount, dateTime(x.at), txMeta[x.status].label, x.gatewayRef ?? ""]))}><Download />Ekspor CSV</Button>
        </Toolbar>
      </PageHeader>
      <DataTable<Transaction> label="Transaksi" rows={rows} getId={(x) => x.id} initialSort={{ id: "at", dir: "desc" }} storageKey="trx"
        columns={[
          { id: "id", header: "Transaksi", cell: (x) => <span className="font-mono text-xs font-medium">{x.id}</span>, sort: (x) => x.id, hideable: false },
          { id: "bk", header: "Booking", cell: (x) => (ix.booking.get(x.bookingId) ? <BookingRef id={x.bookingId} /> : <span className="font-mono text-xs">{x.bookingId}</span>) },
          { id: "c", header: "Pelanggan", cell: (x) => { const b = ix.booking.get(x.bookingId); return b ? ix.customer.get(b.customerId)!.name : db.reservations.find((r) => r.id === x.bookingId)?.customerName ?? "—"; } },
          { id: "k", header: "Jenis", cell: (x) => (x.amount < 0 ? "Refund" : x.kind === "FULL" ? "Lunas langsung" : x.kind === "DP" ? "DP" : "Pelunasan") },
          { id: "m", header: "Metode", cell: (x) => x.method },
          { id: "a", header: "Nominal", align: "right", cell: (x) => rupiah(x.amount), sort: (x) => x.amount },
          { id: "at", header: "Waktu (WIB)", cell: (x) => <span className="tabular">{dateTime(x.at)}</span>, sort: (x) => x.at },
          { id: "st", header: "Status", cell: (x) => <StatusOf meta={txMeta[x.status]} />, sort: (x) => x.status },
          { id: "pr", header: "Bukti", cell: (x) => (x.proof.status === "none" ? <span className="text-ink-subtle">—</span> : <StatusOf meta={proofMeta[x.proof.status]} />) },
          { id: "ref", header: "Ref gateway", cell: (x) => <span className="font-mono text-2xs text-ink-muted">{x.gatewayRef ?? "—"}</span>, defaultHidden: true },
        ]} />
    </Page>
  );
}
