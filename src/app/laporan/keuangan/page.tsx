"use client";
import * as React from "react";
import { Page, PageHeader, Toolbar, StatStrip, Section, BarList } from "@/components/app/page";
import { usePeriod, ExportButton, Columns } from "@/components/app/report";
import { Callout } from "@/components/ui/callout";
import { useDerived, useNow } from "@/data/store";
import { rupiah, dateLabel } from "@/lib/format";

export default function LaporanKeuangan() {
  const t = useNow();
  const p = usePeriod(t);
  const d = useDerived((db) => {
    const inP = (iso: string) => Date.parse(iso) >= p.from && Date.parse(iso) <= p.to;
    const tx = db.transactions.filter((x) => (x.status === "success" || x.status === "refunded") && inP(x.at));
    const cashIn = tx.filter((x) => x.amount > 0).reduce((s, x) => s + x.amount, 0);
    const refunds = -tx.filter((x) => x.amount < 0).reduce((s, x) => s + x.amount, 0);
    const paidItems = db.batches.filter((b) => inP(b.createdAt)).flatMap((b) => b.items.filter((i) => i.status === "paid"));
    const honorPaid = paidItems.reduce((s, i) => s + i.total, 0);
    const payoutFees = paidItems.reduce((s, i) => s + i.fee, 0);
    const honorOwed = db.earnings.filter((e) => e.status === "eligible" || e.status === "failed" || e.status === "in_batch").reduce((s, e) => s + e.amount + e.adjustment, 0);
    const exp = db.expenses.filter((e) => e.status === "Disetujui" && inP(e.date));
    const expenses = exp.reduce((s, e) => s + e.amount, 0);
    const byCat = Array.from(exp.reduce((m, e) => m.set(e.category, (m.get(e.category) ?? 0) + e.amount), new Map<string, number>()).entries()).sort((a, b) => b[1] - a[1]);
    const weeks: { label: string; value: number }[] = [];
    for (let w = p.from; w < p.to; w += 7 * 86_400_000) weeks.push({ label: dateLabel(w).replace(/ \d{4}$/, ""), value: tx.filter((x) => x.amount > 0 && Date.parse(x.at) >= w && Date.parse(x.at) < w + 7 * 86_400_000).reduce((s, x) => s + x.amount, 0) });
    const byMethod = Array.from(tx.filter((x) => x.amount > 0).reduce((m, x) => m.set(x.method, (m.get(x.method) ?? 0) + x.amount), new Map<string, number>()).entries());
    return { cashIn, refunds, honorPaid, payoutFees, honorOwed, expenses, byCat, weeks, byMethod, net: cashIn - refunds - honorPaid - payoutFees - expenses };
  }, [p.from]);
  return (
    <Page>
      <PageHeader title="Laporan Keuangan" description="Basis kas: uang masuk dari transaksi berhasil, dikurangi refund, honor yang benar-benar terbayar (payout berhasil), biaya payout, dan pengeluaran yang disetujui. Honor tidak dihitung ganda di pengeluaran."
        actions={<ExportButton name="laporan-keuangan" header={["Komponen", "Nilai"]} rows={[["Uang masuk", d.cashIn], ["Refund", -d.refunds], ["Honor dibayar", -d.honorPaid], ["Biaya payout", -d.payoutFees], ["Pengeluaran", -d.expenses], ["Arus kas bersih", d.net], ["Kewajiban honor belum dibayar", d.honorOwed]]} />}>
        <Toolbar>{p.control}</Toolbar>
      </PageHeader>
      <StatStrip items={[{ label: "Uang masuk", value: rupiah(d.cashIn), href: "/keuangan/transaksi" }, { label: "Honor dibayar", value: rupiah(d.honorPaid), href: "/keuangan/payout" }, { label: "Pengeluaran", value: rupiah(d.expenses), href: "/keuangan/pengeluaran" }, { label: "Arus kas bersih", value: rupiah(d.net) }]} />
      <Callout tone="info" title={`Kewajiban honor belum dibayar: ${rupiah(d.honorOwed)}`}>Honor siap dibayar / sedang diproses / gagal payout — belum keluar dari kas. Refund {rupiah(d.refunds)}, biaya payout {rupiah(d.payoutFees)}.</Callout>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Uang masuk per minggu"><div className="rounded-lg border border-line p-4"><Columns data={d.weeks} format={(n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} jt` : n.toLocaleString("id-ID"))} /></div></Section>
        <Section title="Pengeluaran per kategori"><div className="rounded-lg border border-line p-4">{d.byCat.length ? <BarList items={d.byCat.map(([c, v]) => ({ label: c, value: v }))} format={rupiah} /> : <p className="text-sm text-ink-muted">Belum ada pengeluaran disetujui.</p>}</div></Section>
        <Section title="Uang masuk per metode"><div className="rounded-lg border border-line p-4"><BarList items={d.byMethod.map(([m, v]) => ({ label: m, value: v }))} format={rupiah} /></div></Section>
      </div>
    </Page>
  );
}
