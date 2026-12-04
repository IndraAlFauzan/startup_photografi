"use client";
import * as React from "react";
import { Page, PageHeader, Toolbar, StatStrip, Section, BarList } from "@/components/app/page";
import { GeoFilterBar, useGeoFilter } from "@/components/app/filters";
import { usePeriod, ExportButton, Columns } from "@/components/app/report";
import { useDerived, useNow } from "@/data/store";
import { rupiah, num, pct, dateLabel } from "@/lib/format";

export default function PerformaBisnis() {
  const t = useNow();
  const p = usePeriod(t);
  const geo = useGeoFilter();
  const d = useDerived((db, ix) => {
    const inP = db.bookings.filter((b) => Date.parse(b.bookedAt) >= p.from && Date.parse(b.bookedAt) <= p.to && geo.match(b, ix));
    const live = inP.filter((b) => b.exception !== "cancelled");
    const gmv = live.reduce((s, b) => s + b.price.total, 0);
    const bySvc = new Map<string, { n: number; v: number }>();
    live.forEach((b) => { const s = ix.pkg.get(b.packageId)!.service; const x = bySvc.get(s) ?? { n: 0, v: 0 }; x.n++; x.v += b.price.total; bySvc.set(s, x); });
    const weeks: { label: string; value: number }[] = [];
    for (let w = p.from; w < p.to; w += 7 * 86_400_000) weeks.push({ label: dateLabel(w).replace(/ \d{4}$/, ""), value: live.filter((b) => Date.parse(b.bookedAt) >= w && Date.parse(b.bookedAt) < w + 7 * 86_400_000).length });
    const rsv = db.reservations.filter((r) => Date.parse(r.createdAt) >= p.from);
    const customers = new Set(live.map((b) => b.customerId));
    const repeat = Array.from(customers).filter((c) => (ix.bookingsByCustomer.get(c) ?? []).length > 1).length;
    const cancel = inP.filter((b) => b.exception === "cancelled").length;
    const promo = live.filter((b) => b.price.promoCode).length;
    return { n: live.length, gmv, aov: live.length ? gmv / live.length : 0, bySvc: Array.from(bySvc.entries()).sort((a, b) => b[1].v - a[1].v), weeks, rsvExpired: rsv.filter((r) => r.status === "expired").length, rsvPending: rsv.filter((r) => r.status === "pending").length, repeatRate: customers.size ? repeat / customers.size : 0, cancel, cancelRate: inP.length ? cancel / inP.length : 0, promoRate: live.length ? promo / live.length : 0 };
  }, [p.from, geo.match]);
  return (
    <Page>
      <PageHeader title="Performa Bisnis" description="Dihitung dari tanggal pemesanan (bukan tanggal sesi). Nilai booking memakai snapshot harga." actions={<ExportButton name="performa-bisnis" header={["Layanan", "Booking", "Nilai"]} rows={d.bySvc.map(([s, x]) => [s, x.n, x.v])} />}>
        <Toolbar>{p.control}<GeoFilterBar /></Toolbar>
      </PageHeader>
      <StatStrip items={[{ label: "Booking masuk", value: num(d.n), href: "/booking" }, { label: "Nilai booking", value: rupiah(d.gmv) }, { label: "Rata-rata per booking", value: rupiah(d.aov) }, { label: "Pelanggan berulang", value: pct(d.repeatRate, 1), href: "/pelanggan?view=repeat" }]} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Booking per minggu"><div className="rounded-lg border border-line p-4"><Columns data={d.weeks} /></div></Section>
        <Section title="Nilai per layanan"><div className="rounded-lg border border-line p-4"><BarList items={d.bySvc.map(([s, x]) => ({ label: s, value: x.v, sub: `${x.n} booking` }))} format={rupiah} /></div></Section>
      </div>
      <StatStrip items={[{ label: "Dibatalkan", value: `${d.cancel} (${pct(d.cancelRate, 1)})`, href: "/booking?view=inactive" }, { label: "Memakai promo", value: pct(d.promoRate, 1), href: "/katalog/promo" }, { label: "Reservasi kedaluwarsa", value: num(d.rsvExpired), note: "Checkout tidak dibayar", href: "/booking?tab=reservasi" }, { label: "Reservasi berjalan", value: num(d.rsvPending) }]} />
    </Page>
  );
}
