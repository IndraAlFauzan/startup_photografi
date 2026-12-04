"use client";
import * as React from "react";
import { Card, Empty, JobCard, OfferCard, PageTitle } from "@/components/portal/kit";
import { usePortal } from "@/components/portal/portal-context";
import { useMine } from "@/components/portal/use-mine";
import { ViewChips } from "@/components/app/views";
import { useDB } from "@/data/store";
import { relative, dayLabel } from "@/lib/format";

type Tab = "offers" | "upcoming" | "progress" | "history" | "declined";
export default function Pekerjaan() {
  const { fid } = usePortal();
  const { ix } = useDB();
  const m = useMine(fid);
  const [tab, setTab] = React.useState<Tab>(m.offers.length ? "offers" : "upcoming");
  const progress = m.jobs.filter((j) => !j.b.exception && ["session_done", "editing_queue", "editing", "editing_done"].includes(j.b.status));
  return (
    <div>
      <PageTitle title="Pekerjaan" sub="Penawaran, sesi yang sudah Anda terima, dan riwayat pekerjaan." />
      <ViewChips value={tab} onChange={setTab} views={[{ id: "offers", label: "Penawaran", count: m.offers.length, tone: "warning" }, { id: "upcoming", label: "Mendatang", count: m.upcoming.length }, { id: "progress", label: "Berjalan", count: progress.length }, { id: "history", label: "Riwayat", count: m.history.length }, { id: "declined", label: "Ditolak", count: m.declined.length }]} />
      <Card className="mt-3">
        {tab === "offers" ? (m.offers.length ? m.offers.map((a) => <OfferCard key={a.id} a={a} fid={fid} />) : <Empty>Tidak ada penawaran yang menunggu jawaban.</Empty>) : null}
        {tab === "upcoming" ? (m.upcoming.length ? m.upcoming.map((j) => <JobCard key={j.b.id} b={j.b} role={j.isEditor ? "Foto + edit" : "Fotografer"} note={<span className="text-ink-muted">{relative(j.b.start, m.t)}</span>} />) : <Empty>Belum ada sesi mendatang.</Empty>) : null}
        {tab === "progress" ? (progress.length ? progress.map((j) => <JobCard key={j.b.id} b={j.b} role={j.isEditor ? "Editor" : "Fotografer"} />) : <Empty>Tidak ada pekerjaan berjalan.</Empty>) : null}
        {tab === "history" ? (m.history.length ? m.history.slice().reverse().map((j) => <JobCard key={j.b.id} b={j.b} />) : <Empty>Belum ada riwayat.</Empty>) : null}
        {tab === "declined" ? (m.declined.length ? <ul>{m.declined.map((a) => { const b = ix.booking.get(a.bookingId)!; return <li key={a.id} className="border-t border-line px-4 py-3 text-sm first:border-t-0"><div className="font-medium">{ix.pkg.get(b.packageId)!.name} · {ix.loc.get(b.locationId)!.name}</div><div className="text-xs text-ink-muted">{dayLabel(b.start, "Asia/Jakarta")} · alasan: {a.declineReason ?? "—"}</div></li>; })}</ul> : <Empty>Belum pernah menolak penawaran.</Empty>) : null}
      </Card>
    </div>
  );
}
