"use client";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Check, Clock, ExternalLink, FolderOpen, Lock, MapPin, MessageCircle, Phone, Upload } from "lucide-react";
import { Card, CardHead, JobStatus, OfferCard, When, tzOf } from "@/components/portal/kit";
import { usePortal } from "@/components/portal/portal-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Callout } from "@/components/ui/callout";
import { useDB, now } from "@/data/store";
import { flRole, flTransition, flUpload } from "@/data/actions";
import { canTransition, WORK_FLOW, WORK_LABEL } from "@/domain/rules";
import type { WorkStatus } from "@/domain/types";
import { TZ_LABEL } from "@/domain/types";
import { workMeta } from "@/lib/status";
import { dateTime, relative, rupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

const NEXT: Partial<Record<WorkStatus, { to: WorkStatus; label: string }>> = {
  scheduled: { to: "in_session", label: "Mulai sesi" },
  in_session: { to: "session_done", label: "Sesi selesai" },
  session_done: { to: "editing", label: "Mulai editing" },
  editing_queue: { to: "editing", label: "Mulai editing" },
  editing: { to: "editing_done", label: "Editing selesai" },
};

export default function JobDetail() {
  const { id } = useParams<{ id: string }>();
  const { fid } = usePortal();
  const { db, ix } = useDB();
  const [n, setN] = React.useState("");
  const b = ix.booking.get(id);
  const mine = (ix.assignmentsByBooking.get(id) ?? []).filter((a) => a.freelancerId === fid);
  if (!b || !mine.length) return <div className="flex flex-col items-start gap-3"><BackLink /><Callout tone="warning" title="Pekerjaan tidak ditemukan">Booking ini tidak ditugaskan kepada Anda.</Callout></div>;
  const offer = mine.find((a) => a.status === "offered");
  const accepted = mine.find((a) => a.status === "accepted");
  const role = flRole(fid, id);
  const t = now();
  const tz = tzOf(b);
  const l = ix.loc.get(b.locationId)!;
  const r = ix.region.get(l.regionId)!;
  const pkg = ix.pkg.get(b.packageId)!;
  const c = ix.customer.get(b.customerId)!;
  const folder = ix.folder.get(id);
  const team = (ix.assignmentsByBooking.get(id) ?? []).filter((a) => a.status === "accepted" && a.freelancerId !== fid);
  const next = NEXT[b.status];
  const canNext = next && accepted && !b.exception && ((next.to === "editing" || next.to === "editing_done") ? role.editor : role.photographer);
  const check = next ? canTransition(db, ix, b, next.to, t) : null;
  const doStep = (to: WorkStatus) => { const x = flTransition(fid, id, to); x.ok ? toast.success(x.message) : toast.error(x.message); };
  const upload = (sub: "raw" | "edited") => { const x = flUpload(fid, id, sub, Number(n)); if (x.ok) { toast.success(x.message); setN(""); } else toast.error(x.message); };
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.customAddress ?? l.address)}`;
  const wa = `https://wa.me/62${c.phone.replace(/^0/, "")}`;
  return (
    <div className="flex flex-col gap-4">
      <BackLink />
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold">{pkg.name}</h1>
          <p className="flex items-center gap-1 text-sm text-ink-muted"><Clock className="size-3.5" /><When b={b} /></p>
        </div>
        <JobStatus b={b} />
      </div>

      {offer ? <Card><OfferCard a={offer} fid={fid} /></Card> : null}

      {accepted && !b.exception ? (
        <Card className="p-4">
          <ol className="mb-3 flex gap-1" aria-label="Tahap pekerjaan">{WORK_FLOW.map((s, k) => <li key={s} title={workMeta[s].label} className={cn("h-1.5 flex-1 rounded-full", k <= WORK_FLOW.indexOf(b.status) ? "bg-accent" : "bg-line")}><span className="sr-only">{workMeta[s].label}</span></li>)}</ol>
          <div className="text-sm">Tahap saat ini: <b className="font-semibold">{WORK_LABEL[b.status]}</b></div>
          {canNext && next ? (
            <div className="mt-3 flex flex-col gap-1.5">
              <Button variant="primary" size="lg" disabled={!check?.ok} onClick={() => doStep(next.to)}><Check />{next.label}</Button>
              {!check?.ok ? <p className="text-xs text-ink-muted">Belum bisa: {/lunas|pelunasan|pembayaran/i.test(check?.reason ?? "") ? "menunggu konfirmasi admin — hubungi admin bila sesi sudah harus mulai" : check?.reason}</p> : null}
              {b.status === "session_done" && role.editor ? <button type="button" className="self-start text-xs font-medium text-ink-muted underline" onClick={() => doStep("editing_queue")}>Masukkan ke antrean editing dulu</button> : null}
            </div>
          ) : b.status === "editing_done" ? <p className="mt-2 text-sm text-ink-muted">Hasil sedang diperiksa admin sebelum dikirim ke pelanggan.</p> : b.status === "delivered" ? <p className="mt-2 text-sm text-success-fg">Foto sudah dikirim ke pelanggan. Honor diproses sesuai kebijakan pembayaran.</p> : null}
        </Card>
      ) : null}
      {b.exception ? <Callout tone="danger" title={b.exception === "cancelled" ? "Booking dibatalkan" : "Pelanggan tidak hadir"}>Pekerjaan ini tidak perlu dilanjutkan.</Callout> : null}

      <div className="grid gap-4 [&>*]:min-w-0 md:grid-cols-2">
        <Card>
          <CardHead title="Sesi & lokasi" />
          <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-2 px-4 pb-4 text-sm">
            <dt className="text-ink-muted">Waktu</dt><dd><When b={b} /> · {b.durationMin} menit</dd>
            <dt className="text-ink-muted">Zona waktu</dt><dd>{TZ_LABEL[tz]} ({r.city})</dd>
            <dt className="text-ink-muted">Lokasi</dt><dd>{b.customAddress ? "Lokasi pilihan pelanggan (lihat alamat)" : l.name}<a href={maps} target="_blank" rel="noopener noreferrer" className="ml-1 inline-flex items-center gap-0.5 text-xs font-medium text-accent hover:underline">Peta<ExternalLink className="size-3" /></a></dd>
            {b.customAddress ? <><dt className="text-ink-muted">Alamat sesi</dt><dd className="font-medium">{b.customAddress}</dd></> : null}
            <dt className="text-ink-muted">Titik temu</dt><dd>{l.meetingPoint}</dd>
            <dt className="text-ink-muted">Akses</dt><dd>{l.access}</dd>
            <dt className="text-ink-muted">Hasil</dt><dd>{pkg.photos} file · {pkg.edited} foto edit</dd>
            <dt className="text-ink-muted">Deadline edit</dt><dd className={b.editingDue && Date.parse(b.editingDue) < t && !["editing_done", "delivered"].includes(b.status) ? "font-medium text-danger-fg" : ""}>{b.editingDue ? `${dateTime(b.editingDue, tz)} (${relative(b.editingDue, t)})` : "—"}</dd>
            <dt className="text-ink-muted">Tim</dt><dd>{team.length ? team.map((a) => `${ix.fl.get(a.freelancerId)!.name} (${a.role === "editor" ? "editor" : "fotografer"})`).join(", ") : "Hanya Anda"}{accepted && !role.editor ? <span className="block text-xs text-ink-muted">Editing dialihkan ke editor lain.</span> : null}</dd>
          </dl>
        </Card>

        <Card>
          <CardHead title="Pelanggan" />
          {accepted ? (
            <div className="flex flex-col gap-3 px-4 pb-4">
              <div><div className="font-medium">{c.name}</div><div className="text-sm text-ink-muted">Booking {b.id}</div></div>
              <div className="flex gap-2"><Button asChild><a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle />WhatsApp</a></Button><Button variant="ghost" asChild><a href={`tel:${c.phone}`}><Phone />{c.phone}</a></Button></div>
              <p className="text-xs text-ink-muted">Info pembayaran pelanggan tidak ditampilkan di portal freelancer.</p>
            </div>
          ) : <p className="flex items-center gap-1.5 px-4 pb-4 text-sm text-ink-muted"><Lock className="size-3.5" />Identitas & kontak pelanggan terbuka setelah Anda menerima pekerjaan.</p>}
        </Card>

        {accepted ? (
          <Card className="md:col-span-2">
            <CardHead title="Folder foto" sub="Akses Anda di Google Drive (simulasi). Folder bukti pembayaran tidak dibagikan ke freelancer." />
            {folder && folder.status !== "failed" ? (
              <div className="flex flex-col gap-3 px-4 pb-4">
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {([["03. Foto Mentah", folder.counts.raw, role.photographer || role.editor], ["04. Hasil Editing", folder.counts.edited, role.editor]] as const).map(([name, count, ok]) => (
                    <li key={name} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm"><FolderOpen className="size-4 text-ink-subtle" /><span className="flex-1">{name}</span><span className="tabular font-medium">{count} file</span>{!ok ? <Lock className="size-3.5 text-ink-subtle" aria-label="Tanpa akses" /> : null}</li>
                  ))}
                </ul>
                {(role.photographer && ["in_session", "session_done", "editing_queue"].includes(b.status)) || (role.editor && ["editing_queue", "editing"].includes(b.status)) ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Input aria-label="Jumlah file diunggah" inputMode="numeric" placeholder="Jumlah file" value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, ""))} className="w-32" />
                    {role.photographer && b.status !== "editing" ? <Button disabled={!Number(n)} onClick={() => upload("raw")}><Upload />Catat upload foto mentah</Button> : null}
                    {role.editor && (b.status === "editing" || b.status === "editing_queue") ? <Button disabled={!Number(n)} onClick={() => upload("edited")}><Upload />Catat upload hasil edit</Button> : null}
                    <span className="w-full text-xs text-ink-muted">Unggah file ke folder Drive, lalu catat jumlahnya di sini agar admin dan sistem tahu file sudah lengkap.</span>
                  </div>
                ) : null}
              </div>
            ) : <p className="px-4 pb-4 text-sm text-ink-muted">Folder sedang disiapkan admin.</p>}
          </Card>
        ) : null}

        {accepted ? <Card className="md:col-span-2"><CardHead title="Honor pekerjaan ini" /><div className="px-4 pb-4 text-sm">{db.earnings.filter((e) => e.bookingId === id && e.freelancerId === fid).map((e) => <div key={e.id} className="flex justify-between gap-3"><span>{e.kind}{e.adjustmentNote ? ` · ${e.adjustmentNote}` : ""}</span><span className="tabular font-medium">{rupiah(e.amount + e.adjustment)}</span></div>)}<Link href="/portal/honor" className="mt-1 inline-block text-xs font-medium text-accent hover:underline">Lihat status pembayaran</Link></div></Card> : null}
      </div>
    </div>
  );
}

function BackLink() {
  return <Link href="/portal/pekerjaan" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink"><ArrowLeft className="size-4" />Pekerjaan</Link>;
}
