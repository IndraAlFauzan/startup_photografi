"use client";
import * as React from "react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Card, CardHead, Empty, JobCard, PageTitle, tzOf } from "@/components/portal/kit";
import { usePortal } from "@/components/portal/portal-context";
import { useMine } from "@/components/portal/use-mine";
import { Tabs, TabList, TabPanel } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/field";
import { useDB } from "@/data/store";
import { flSetAvailability } from "@/data/actions";
import { ymdIn, dayLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

const DOW = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export default function PortalJadwal() {
  const { fid } = usePortal();
  const { ix } = useDB();
  const m = useMine(fid);
  const f = ix.fl.get(fid)!;
  const byDay = new Map<string, typeof m.upcoming>();
  m.upcoming.forEach((j) => { const k = ymdIn(j.b.start, tzOf(j.b)); byDay.set(k, [...(byDay.get(k) ?? []), j]); });
  return (
    <div>
      <PageTitle title="Jadwal & ketersediaan" sub="Sesi yang sudah Anda terima, dan hari ketika Anda bisa ditugaskan." />
      <Tabs defaultValue="jadwal">
        <TabList variant="underline" items={[{ value: "jadwal", label: "Jadwal", count: m.upcoming.length }, { value: "ketersediaan", label: "Ketersediaan" }]} />
        <TabPanel value="jadwal" className="mt-4 flex flex-col gap-4 outline-none">
          {byDay.size === 0 ? <Card><Empty>Belum ada sesi mendatang.</Empty></Card> : Array.from(byDay.entries()).map(([d, list]) => (
            <Card key={d}><CardHead title={dayLabel(d + "T05:00:00Z", "Asia/Jakarta")} sub={`${list.length} sesi${list.length >= f.maxSessionsPerDay ? " · kapasitas harian penuh" : ""}`} />{list.map((j) => <JobCard key={j.b.id} b={j.b} />)}</Card>
          ))}
        </TabPanel>
        <TabPanel value="ketersediaan" className="mt-4 outline-none"><Availability fid={fid} /></TabPanel>
      </Tabs>
    </div>
  );
}

function Availability({ fid }: { fid: string }) {
  const { ix } = useDB();
  const m = useMine(fid);
  const f = ix.fl.get(fid)!;
  const [off, setOff] = React.useState<number[]>(f.offDays);
  const [cap, setCap] = React.useState({ s: String(f.maxSessionsPerDay), e: String(f.maxEditing) });
  React.useEffect(() => { setOff(f.offDays); setCap({ s: String(f.maxSessionsPerDay), e: String(f.maxEditing) }); }, [f]);
  const todayKey = ymdIn(m.t, "Asia/Jakarta");
  const [month, setMonth] = React.useState(() => todayKey.slice(0, 7));
  const [y, mo] = month.split("-").map(Number) as [number, number];
  const first = Date.UTC(y, mo - 1, 1), days = new Date(Date.UTC(y, mo, 0)).getUTCDate(), lead = (new Date(first).getUTCDay() + 6) % 7;
  const sessions = new Map<string, number>();
  m.upcoming.concat(m.jobs.filter((j) => j.isPhotographer && !j.b.exception)).forEach((j) => { const k = ymdIn(j.b.start, tzOf(j.b)); sessions.set(k, (sessions.get(k) ?? 0) + 1); });
  const blocked = new Set(f.blockedDates ?? []);
  const toggleDate = (d: string) => { const next = new Set(blocked); if (next.has(d)) next.delete(d); else next.add(d); const r = flSetAvailability(fid, { blockedDates: Array.from(next).sort() }); r.ok ? toast.success(next.has(d) ? `${dayLabel(d + "T05:00:00Z", "Asia/Jakarta")} ditandai tidak tersedia` : "Tanggal dibuka kembali") : toast.error(r.message); };
  const shift = (n: number) => { const dt = new Date(Date.UTC(y, mo - 1 + n, 1)); setMonth(dt.toISOString().slice(0, 7)); };
  return (
    <div className="grid gap-4 [&>*]:min-w-0 lg:grid-cols-[1.2fr_1fr]">
      <Card>
        <CardHead title="Tanggal tidak tersedia" sub="Ketuk tanggal untuk menandai tidak tersedia. Tanggal yang sudah ada sesi diterima tidak bisa diblokir." action={<div className="flex items-center gap-1"><IconButton size="sm" label="Bulan sebelumnya" icon={<ChevronLeft />} onClick={() => shift(-1)} /><span className="w-28 text-center text-sm font-medium">{new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(first + 5 * 3600_000)}</span><IconButton size="sm" label="Bulan berikutnya" icon={<ChevronRight />} onClick={() => shift(1)} /></div>} />
        <div className="px-4 pb-4">
          <div className="grid grid-cols-7 gap-1 text-center text-2xs font-medium text-ink-muted">{["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => <div key={d} className="py-1">{d}</div>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: lead }, (_, i) => <div key={"x" + i} />)}
            {Array.from({ length: days }, (_, i) => {
              const d = `${month}-${String(i + 1).padStart(2, "0")}`;
              const dow = new Date(first + i * 86_400_000).getUTCDay();
              const isOff = off.includes(dow), isBlocked = blocked.has(d), past = d < todayKey, n = sessions.get(d) ?? 0;
              return (
                <button key={d} type="button" disabled={past} onClick={() => toggleDate(d)} aria-pressed={isBlocked} aria-label={`${d}${isBlocked ? ", tidak tersedia" : isOff ? ", libur rutin" : ""}${n ? `, ${n} sesi` : ""}`}
                  className={cn("flex aspect-square flex-col items-center justify-center rounded-md border text-sm transition-colors disabled:opacity-40",
                    isBlocked ? "border-danger-fg/40 bg-danger-bg text-danger-fg" : isOff ? "border-line bg-sunken text-ink-subtle" : "border-line hover:border-line-strong",
                    d === todayKey && "ring-2 ring-accent")}>
                  <span className="font-medium">{i + 1}</span>
                  {n ? <span className="tabular text-2xs text-info-fg">{n} sesi</span> : isBlocked ? <span className="text-2xs">blokir</span> : isOff ? <span className="text-2xs">libur</span> : null}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-ink-muted"><span className="flex items-center gap-1"><span className="size-3 rounded-xs bg-danger-bg" />Tidak tersedia</span><span className="flex items-center gap-1"><span className="size-3 rounded-xs bg-sunken" />Libur rutin</span><span className="text-info-fg">“n sesi” = sesi yang sudah Anda terima</span></div>
        </div>
      </Card>
      <div className="flex flex-col gap-4">
        <Card>
          <CardHead title="Hari libur rutin" sub="Admin tidak akan menawarkan sesi pada hari ini." />
          <div className="flex flex-wrap gap-1.5 px-4 pb-3">{DOW.map((d, i) => <button key={d} type="button" aria-pressed={off.includes(i)} onClick={() => setOff((o) => (o.includes(i) ? o.filter((x) => x !== i) : [...o, i].sort()))} className={cn("rounded-md border px-2.5 py-1.5 text-sm", off.includes(i) ? "border-ink bg-ink text-bg" : "border-line hover:border-line-strong")}>{d}</button>)}</div>
          <div className="px-4 pb-4"><Button variant="primary" disabled={JSON.stringify(off) === JSON.stringify(f.offDays)} onClick={() => { const r = flSetAvailability(fid, { offDays: off }); r.ok ? toast.success(r.message) : toast.error(r.message); }}>Simpan hari libur</Button></div>
        </Card>
        <Card>
          <CardHead title="Kapasitas kerja" sub="Batas ini dipakai sistem saat merekomendasikan dan menugaskan Anda." />
          <div className="grid grid-cols-2 gap-3 px-4 pb-4">
            <label className="text-sm">Maks. sesi per hari<Input inputMode="numeric" className="mt-1" value={cap.s} onChange={(e) => setCap({ ...cap, s: e.target.value.replace(/\D/g, "") })} /></label>
            <label className="text-sm">Maks. editing bersamaan<Input inputMode="numeric" className="mt-1" value={cap.e} onChange={(e) => setCap({ ...cap, e: e.target.value.replace(/\D/g, "") })} /></label>
            <div className="col-span-2"><Button variant="primary" disabled={Number(cap.s) === f.maxSessionsPerDay && Number(cap.e) === f.maxEditing} onClick={() => { const r = flSetAvailability(fid, { maxSessionsPerDay: Number(cap.s), maxEditing: Number(cap.e) }); r.ok ? toast.success(r.message) : toast.error(r.message); }}>Simpan kapasitas</Button></div>
          </div>
        </Card>
      </div>
    </div>
  );
}
