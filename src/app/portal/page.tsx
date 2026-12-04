"use client";
import Link from "next/link";
import { Card, CardHead, Empty, JobCard, OfferCard, Stat, tzOf } from "@/components/portal/kit";
import { usePortal } from "@/components/portal/portal-context";
import { useMine } from "@/components/portal/use-mine";
import { useDB } from "@/data/store";
import { msgMeta } from "@/lib/status";
import { StatusOf } from "@/components/ui/status-badge";
import { rupiah, relative, ymdIn, dayLabel, timeLabel } from "@/lib/format";

export default function PortalHome() {
  const { fid } = usePortal();
  const { ix } = useDB();
  const m = useMine(fid);
  const f = ix.fl.get(fid)!;
  const today = m.upcoming.filter((j) => ymdIn(j.b.start, tzOf(j.b)) === ymdIn(m.t, tzOf(j.b)));
  const soon = m.upcoming.filter((j) => !today.includes(j)).slice(0, 4);
  const late = m.editing.filter((j) => j.b.editingDue && Date.parse(j.b.editingDue) < m.t);
  const eligible = m.earnings.filter((e) => e.status === "eligible").reduce((s, e) => s + e.amount + e.adjustment, 0);
  const hour = Number(timeLabel(m.t, "Asia/Jakarta").slice(0, 2));
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-semibold">Selamat {hour < 11 ? "pagi" : hour < 15 ? "siang" : hour < 18 ? "sore" : "malam"}, {f.name.split(" ")[0]}</h1>
        <p className="text-sm text-ink-muted">{dayLabel(m.t, "Asia/Jakarta")}. Jam sesi ditampilkan dalam zona waktu lokasi.</p>
      </div>
      {!f.bank.verified ? <div className="rounded-xl bg-warning-bg px-4 py-3 text-sm text-warning-fg">Rekening Anda belum diverifikasi admin — honor belum bisa ditransfer. <Link href="/portal/honor" className="font-medium underline">Periksa rekening</Link></div> : null}
      <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0 md:grid-cols-4">
        <Stat label="Penawaran baru" value={m.offers.length} href="/portal/pekerjaan" tone={m.offers.length ? "warning" : undefined} />
        <Stat label="Sesi hari ini" value={today.length} href="/portal/jadwal" />
        <Stat label="Editing aktif" value={`${m.editing.length}${late.length ? ` · ${late.length} telat` : ""}`} href="/portal/editing" tone={late.length ? "danger" : undefined} />
        <Stat label="Honor siap dibayar" value={rupiah(eligible)} href="/portal/honor" />
      </div>
      <div className="grid gap-5 [&>*]:min-w-0 lg:grid-cols-2">
        <Card><CardHead title="Penawaran menunggu jawaban" sub="Identitas pelanggan terlihat setelah Anda menerima" />{m.offers.length ? m.offers.map((a) => <OfferCard key={a.id} a={a} fid={fid} />) : <Empty>Tidak ada penawaran baru.</Empty>}</Card>
        <div className="flex flex-col gap-5">
          <Card><CardHead title="Sesi hari ini" action={<Link href="/portal/jadwal" className="text-sm font-medium text-accent hover:underline">Jadwal</Link>} />{today.length ? today.map((j) => <JobCard key={j.b.id} b={j.b} />) : <Empty>Tidak ada sesi hari ini.</Empty>}</Card>
          <Card><CardHead title="Berikutnya" />{soon.length ? soon.map((j) => <JobCard key={j.b.id} b={j.b} note={<span className="text-ink-muted">{relative(j.b.start, m.t)}</span>} />) : <Empty>Belum ada sesi mendatang.</Empty>}</Card>
        </div>
        <Card><CardHead title="Deadline editing terdekat" action={<Link href="/portal/editing" className="text-sm font-medium text-accent hover:underline">Semua editing</Link>} />
          {m.editing.length ? m.editing.slice().sort((a, b) => (a.b.editingDue ?? "").localeCompare(b.b.editingDue ?? "")).slice(0, 4).map((j) => <JobCard key={j.b.id} b={j.b} role="Editor" note={<span className={j.b.editingDue && Date.parse(j.b.editingDue) < m.t ? "font-medium text-danger-fg" : "text-ink-muted"}>Deadline {relative(j.b.editingDue!, m.t)}</span>} />) : <Empty>Tidak ada editing aktif.</Empty>}
        </Card>
        <Card><CardHead title="Pesan terbaru" action={<Link href="/portal/notifikasi" className="text-sm font-medium text-accent hover:underline">Semua</Link>} />
          {m.messages.length ? <ul>{m.messages.slice(0, 5).map((x) => <li key={x.id} className="flex items-start gap-3 border-t border-line px-4 py-2.5 text-sm first:border-t-0"><div className="min-w-0 flex-1"><div className="font-medium">{x.event}</div><p className="line-clamp-2 text-xs text-ink-muted">{x.body}</p></div><div className="flex flex-col items-end gap-1"><StatusOf meta={msgMeta[x.status]} /><span className="text-2xs text-ink-subtle">{relative(x.at, m.t)}</span></div></li>)}</ul> : <Empty>Belum ada pesan.</Empty>}
        </Card>
      </div>
    </div>
  );
}
