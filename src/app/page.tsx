"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { Page, PageHeader, StatStrip, Toolbar, Section } from "@/components/app/page";
import { GeoFilterBar, useGeoFilter } from "@/components/app/filters";
import { openBooking } from "@/components/app/booking-drawer";
import { WorkStatus } from "@/components/app/bits";
import { buildActions } from "@/components/app/actions-feed";
import { Combobox } from "@/components/ui/combobox";
import { StatusBadge } from "@/components/ui/status-badge";
import { useDerived, useNow } from "@/data/store";
import { useQuery } from "@/lib/query";
import { acceptedPhotographer, outstanding, WORK_FLOW } from "@/domain/rules";
import { TZ_LABEL } from "@/domain/types";
import { workMeta } from "@/lib/status";
import { rupiah, timeLabel, ymdIn, num, dayLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

const DAY = 86_400_000;
const PERIODS = [{ value: "today", label: "Hari ini" }, { value: "7d", label: "7 hari ke depan" }, { value: "30d", label: "30 hari terakhir" }];

export default function Overview() {
  const t = useNow();
  const q = useQuery();
  const period = q.get("period", "today");
  const geo = useGeoFilter();
  const d = useDerived((db, ix) => {
    const scoped = db.bookings.filter((b) => geo.match(b, ix));
    const live = scoped.filter((b) => !b.exception);
    const todayKey = (b: typeof live[number]) => { const tz = ix.region.get(ix.loc.get(b.locationId)!.regionId)!.tz; return ymdIn(b.start, tz) === ymdIn(t, tz); };
    const inPeriod = (ms: number) => period === "today" ? false : period === "7d" ? ms >= t && ms < t + 7 * DAY : ms < t && ms >= t - 30 * DAY;
    const sessions = period === "today" ? live.filter(todayKey) : live.filter((b) => inPeriod(Date.parse(b.start)));
    const unassigned = sessions.filter((b) => b.status === "scheduled" && Date.parse(b.start) > t && !acceptedPhotographer(ix, b.id));
    const verify = db.transactions.filter((x) => x.status === "processing" && geo.match(ix.booking.get(x.bookingId)!, ix)).length;
    const editingLate = live.filter((b) => (b.status === "editing" || b.status === "editing_queue") && b.editingDue && Date.parse(b.editingDue) < t).length;
    const revFrom = period === "30d" ? t - 30 * DAY : period === "7d" ? t - 7 * DAY : t - (t % DAY) - 7 * 3600_000;
    const revenue = db.transactions.filter((x) => (x.status === "success" || x.status === "refunded") && Date.parse(x.at) >= revFrom && Date.parse(x.at) <= t && geo.match(ix.booking.get(x.bookingId) ?? scoped[0]!, ix)).reduce((s, x) => s + x.amount, 0);
    const pipeline = WORK_FLOW.map((s) => ({ s, n: live.filter((b) => b.status === s && (s !== "delivered" || Date.parse(b.end) > t - 30 * DAY)).length }));
    const today = live.filter(todayKey).sort((a, b) => a.start.localeCompare(b.start));
    const byLoc = new Map<string, typeof today>();
    today.forEach((b) => byLoc.set(b.locationId, [...(byLoc.get(b.locationId) ?? []), b]));
    const actions = buildActions(db, ix, t, geo.active ? (bid) => geo.match(ix.booking.get(bid)!, ix) : undefined).filter((g) => g.items.length);
    const ind = {
      inSession: live.filter((b) => b.status === "in_session").length,
      upcoming: live.filter(todayKey).filter((b) => Date.parse(b.start) > t).length,
      fresh: live.filter((b) => Date.parse(b.bookedAt) > t - 2 * DAY).length,
      editing: live.filter((b) => b.status === "editing" || b.status === "editing_queue").length,
      ready: live.filter((b) => b.status === "editing_done").length,
      unpaid: live.filter((b) => outstanding(ix, b) > 0).length,
      inbox: db.conversations.filter((c) => c.status !== "handled").length,
      folder: db.folders.filter((f) => f.status !== "ok" && geo.match(ix.booking.get(f.bookingId)!, ix)).length,
      honor: db.earnings.filter((e) => e.status === "eligible").reduce((s2, e) => s2 + e.amount + e.adjustment, 0),
    };
    return { ind, sessions, unassigned, verify, editingLate, revenue, pipeline, byLoc: Array.from(byLoc.entries()).sort((a, b) => b[1].length - a[1].length), actions, todayCount: today.length };
  }, [geo.match, period, Math.floor(t / 60000)]);
  const { db, ix } = useDerived((db2, ix2) => ({ db: db2, ix: ix2 }));
  const geoQs = ["prov", "city", "loc", "ev"].map((k) => (q.get(k) ? `&${k}=${q.get(k)}` : "")).join("");
  const label = PERIODS.find((p) => p.value === period)!.label.toLowerCase();

  return (
    <Page>
      <PageHeader title={`Selamat siang, Indra`} description={`${dayLabel(t, "Asia/Jakarta")} · ${timeLabel(t, "Asia/Jakarta")} WIB. Waktu sesi ditampilkan dalam zona waktu lokasinya.`}>
        <Toolbar>
          <Combobox value={period} onChange={(v) => q.set({ period: v === "today" ? null : v })} options={PERIODS} className="w-[180px]" aria-label="Periode" />
          <GeoFilterBar />
        </Toolbar>
      </PageHeader>

      <StatStrip items={[
        { label: `Sesi ${label}`, value: num(d.sessions.length), note: "Buka daftar sesi", href: `/booking?view=${period === "today" ? "today" : period === "7d" ? "all" : "delivered"}${geoQs}` },
        { label: "Belum ada fotografer", value: num(d.unassigned.length), tone: d.unassigned.length ? "danger" : undefined, note: "Tugaskan dari daftar", href: `/booking?view=unassigned${geoQs}` },
        { label: "Bukti bayar perlu dicek", value: num(d.verify), tone: d.verify ? "warning" : undefined, note: "Verifikasi pembayaran", href: "/keuangan/verifikasi" },
        { label: period === "30d" ? "Uang masuk 30 hari" : period === "7d" ? "Uang masuk 7 hari terakhir" : "Uang masuk hari ini", value: rupiah(d.revenue), note: `Editing terlambat: ${d.editingLate}`, href: "/keuangan/transaksi" },
      ]} />

      <section aria-label="Indikator operasional" className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
        {[
          ["Sesi berlangsung", d.ind.inSession, `/booking?view=today${geoQs}`], ["Sesi mendatang hari ini", d.ind.upcoming, `/booking?view=today${geoQs}`], ["Booking baru (48 jam)", d.ind.fresh, `/booking?view=new${geoQs}`],
          ["Dalam editing", d.ind.editing, `/editing?view=editing${geoQs}`], ["Editing lewat deadline", d.editingLate, `/editing?view=late${geoQs}`], ["Siap dikirim", d.ind.ready, `/pengiriman${geoQs ? "?" + geoQs.slice(1) : ""}`],
          ["Belum lunas", d.ind.unpaid, `/booking?view=await_final${geoQs}`], ["Pesan belum dijawab", d.ind.inbox, "/inbox"], ["Folder bermasalah", d.ind.folder, `/folder?status=failed,permission,sync_stale,pending${geoQs}`], ["Honor siap dibayar", rupiah(d.ind.honor), "/keuangan/honor"],
        ].map(([l, v, h]) => (
          <Link key={l as string} href={h as string} className="flex items-center justify-between gap-2 rounded-md border border-line px-3 py-2 text-sm transition-colors hover:border-line-strong hover:bg-sunken">
            <span className="text-ink-muted">{l}</span><span className="tabular font-semibold">{typeof v === "number" ? num(v) : v}</span>
          </Link>
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Section title="Agenda hari ini" description={`${d.todayCount} sesi di ${d.byLoc.length} lokasi`} actions={<Link href="/jadwal" className="text-sm font-medium text-accent hover:underline">Jadwal lengkap</Link>}>
          {d.byLoc.length === 0 ? <p className="rounded-lg border border-line px-4 py-10 text-center text-sm text-ink-muted">Tidak ada sesi hari ini untuk filter ini.</p> : (
            <div className="flex flex-col gap-3">
              {d.byLoc.slice(0, 6).map(([locId, list]) => {
                const l = ix.loc.get(locId)!; const r = ix.region.get(l.regionId)!;
                return (
                  <div key={locId} className="overflow-hidden rounded-lg border border-line">
                    <div className="flex items-center gap-2 border-b border-line bg-sunken px-4 py-2 text-sm"><MapPin className="size-3.5 text-ink-subtle" /><span className="font-medium">{l.name}</span><span className="text-ink-muted">{r.city} · {TZ_LABEL[r.tz]}</span><span className="tabular ml-auto text-xs text-ink-muted">{list.length} sesi</span></div>
                    <ul>
                      {list.slice(0, 5).map((b, i) => { const a = acceptedPhotographer(ix, b.id); return (
                        <li key={b.id}><button type="button" onClick={() => openBooking(b.id)} className={cn("grid w-full grid-cols-[88px_1fr_auto] items-center gap-3 px-4 py-2 text-left text-sm hover:bg-sunken", i % 2 === 1 && "bg-[color-mix(in_srgb,var(--sunken)_55%,var(--surface))]")}>
                          <span className="tabular text-ink-muted">{timeLabel(b.start, r.tz)}–{timeLabel(b.end, r.tz)}</span>
                          <span className="min-w-0"><span className="block truncate font-medium">{ix.customer.get(b.customerId)!.name}</span><span className="block truncate text-xs text-ink-muted">{ix.pkg.get(b.packageId)!.name} · {a ? ix.fl.get(a.freelancerId)!.name : <span className="text-danger-fg">belum ada fotografer</span>}</span></span>
                          <WorkStatus b={b} />
                        </button></li>
                      ); })}
                      {list.length > 5 ? <li><Link href={`/jadwal?loc=${locId}`} className="block px-4 py-2 text-xs font-medium text-ink-muted hover:bg-sunken hover:text-ink">+{list.length - 5} sesi lainnya</Link></li> : null}
                    </ul>
                  </div>
                );
              })}
              {d.byLoc.length > 6 ? <Link href="/jadwal" className="text-sm font-medium text-accent hover:underline">Lihat {d.byLoc.length - 6} lokasi lainnya</Link> : null}
            </div>
          )}
        </Section>

        <div className="flex flex-col gap-6">
          <Section title="Perlu tindakan" actions={<Link href="/action-center" className="text-sm font-medium text-accent hover:underline">Action Center</Link>}>
            <ul className="overflow-hidden rounded-lg border border-line">
              {d.actions.length === 0 ? <li className="px-4 py-8 text-center text-sm text-ink-muted">Semua beres.</li> : d.actions.slice(0, 8).map((g) => (
                <li key={g.kind}><Link href={g.href} className="flex items-center gap-3 border-b border-line px-4 py-2.5 text-sm last:border-b-0 hover:bg-sunken">
                  <StatusBadge tone={g.severity === "Kritis" ? "danger" : g.severity === "Tinggi" ? "warning" : "neutral"}>{g.severity}</StatusBadge>
                  <span className="min-w-0 flex-1 truncate">{g.title}</span><span className="tabular font-semibold">{g.items.length}</span><ArrowRight className="size-3.5 text-ink-subtle" />
                </Link></li>
              ))}
            </ul>
          </Section>
          <Section title="Alur pekerjaan" description="Proyek aktif per tahap (foto dikirim: 30 hari terakhir)">
            <ul className="overflow-hidden rounded-lg border border-line">
              {d.pipeline.map(({ s, n }) => (
                <li key={s}><Link href={`/proyek?status=${s}${geoQs}`} className="flex items-center gap-3 border-b border-line px-4 py-2 text-sm last:border-b-0 hover:bg-sunken">
                  <span className="flex-1">{workMeta[s].label}</span>
                  <span className="h-1.5 w-28 overflow-hidden rounded-full bg-sunken"><span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (n / Math.max(...d.pipeline.map((p) => p.n), 1)) * 100)}%` }} /></span>
                  <span className="tabular w-10 text-right font-medium">{n}</span>
                </Link></li>
              ))}
            </ul>
          </Section>
        </div>
      </div>
      <p className="text-xs text-ink-muted">{db.bookings.length.toLocaleString("id-ID")} booking · {db.freelancers.length} freelancer · {db.regions.length} kota. Data simulasi konsisten; perubahan tersimpan di browser ini (IndexedDB) dan bisa dikembalikan lewat menu bisnis → Reset data simulasi.</p>
    </Page>
  );
}
