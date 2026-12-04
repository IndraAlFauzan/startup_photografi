"use client";
import * as React from "react";
import Link from "next/link";
import { Page, PageHeader, Toolbar, SearchInput } from "@/components/app/page";
import { DateNav, dayMs } from "@/components/app/date-nav";
import { Combobox } from "@/components/ui/combobox";
import { useDerived, useNow } from "@/data/store";
import { useQuery } from "@/lib/query";
import { TZ_LABEL } from "@/domain/types";
import { ymdIn } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Permintaan (sesi) vs pasokan (kapasitas freelancer yang melayani kota itu) per kota per hari. */
export default function Ketersediaan() {
  const t = useNow();
  const q = useQuery();
  const date = q.get("date", ymdIn(t, "Asia/Jakarta"));
  const prov = q.getList("prov");
  const [s, setS] = React.useState("");
  const days = Array.from({ length: 7 }, (_, i) => dayMs(date) + i * 86_400_000);
  const data = useDerived((db, ix) => db.regions.filter((r) => (!prov.length || prov.includes(r.province)) && (!s || r.city.toLowerCase().includes(s.toLowerCase()))).map((r) => {
    const pool = db.freelancers.filter((f) => f.active && f.coverage.includes(r.id));
    const cells = days.map((d) => {
      const key = ymdIn(d, r.tz), dow = new Date(Date.parse(key + "T05:00:00Z")).getUTCDay();
      const sessions = db.bookings.filter((b) => !b.exception && ix.loc.get(b.locationId)!.regionId === r.id && ymdIn(b.start, r.tz) === key);
      const supply = pool.filter((f) => !f.offDays.includes(dow));
      const cap = supply.reduce((a, f) => a + f.maxSessionsPerDay, 0);
      const assigned = sessions.filter((b) => (ix.assignmentsByBooking.get(b.id) ?? []).some((a) => a.status === "accepted" && a.role === "photographer")).length;
      return { key, sessions: sessions.length, assigned, supply: supply.length, cap, ratio: cap ? sessions.length / cap : sessions.length ? 9 : 0 };
    });
    return { r, pool: pool.length, cells };
  }), [date, prov.join(), s]);
  const provinces = useDerived((db) => Array.from(new Set(db.regions.map((r) => r.province))));
  return (
    <Page>
      <PageHeader title="Wilayah & Ketersediaan" description="Permintaan sesi dibanding kapasitas freelancer yang melayani tiap kota (memperhitungkan hari libur rutin). Merah = beban di atas 80% kapasitas; tambah freelancer atau perluas cakupan wilayah.">
        <Toolbar><DateNav value={date} onChange={(v) => q.set({ date: v })} now={t} step={7} /><SearchInput value={s} onChange={setS} placeholder="Cari kota" /><Combobox multiple label="Provinsi" value={prov} onChange={(v) => q.set({ prov: v })} options={provinces.map((p) => ({ value: p, label: p }))} /></Toolbar>
      </PageHeader>
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full min-w-[980px] border-separate border-spacing-0 text-sm">
          <thead><tr><th className="sticky left-0 z-10 h-9 border-b border-line bg-sunken px-4 text-left text-xs font-medium text-ink-muted">Kota</th><th className="h-9 border-b border-line bg-sunken px-3 text-right text-xs font-medium text-ink-muted">Freelancer</th>
            {days.map((d) => <th key={d} className="h-9 border-b border-l border-line bg-sunken px-3 text-left text-xs font-medium text-ink-muted">{new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", weekday: "short", day: "numeric", month: "short" }).format(d)}</th>)}</tr></thead>
          <tbody>{data.map(({ r, pool, cells }, i) => (
            <tr key={r.id} className={i % 2 ? "[&>td]:bg-[color-mix(in_srgb,var(--sunken)_45%,var(--surface))]" : ""}>
              <td className="sticky left-0 z-[1] border-b border-line bg-surface px-4 py-2"><Link href={`/freelancer?city=${r.id}`} className="font-medium hover:underline">{r.city}</Link><div className="text-xs text-ink-muted">{r.province} · {TZ_LABEL[r.tz]}{r.active ? "" : " · nonaktif"}</div></td>
              <td className="tabular border-b border-line px-3 text-right">{pool}</td>
              {cells.map((c) => (
                <td key={c.key} className="border-b border-l border-line px-2 py-1.5">
                  <Link href={`/jadwal?date=${c.key}&city=${r.id}`} className={cn("block rounded-sm px-1.5 py-1 hover:ring-1 hover:ring-line-strong", c.ratio > 0.8 ? "bg-danger-bg text-danger-fg" : c.ratio > 0.5 ? "bg-warning-bg text-warning-fg" : "")}>
                    <span className="tabular block text-sm font-medium">{c.sessions} <span className="text-xs font-normal">/ {c.cap}</span></span>
                    <span className="block text-2xs opacity-80">{c.supply} tersedia{c.sessions - c.assigned > 0 ? ` · ${c.sessions - c.assigned} belum` : ""}</span>
                  </Link>
                </td>
              ))}
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="text-xs text-ink-muted">Format sel: sesi / kapasitas sesi harian. “belum” = sesi tanpa fotografer yang menerima. Klik sel untuk membuka jadwal kota itu.</p>
    </Page>
  );
}
