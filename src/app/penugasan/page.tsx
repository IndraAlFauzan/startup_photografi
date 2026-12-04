"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Page, PageHeader, Toolbar, SearchInput } from "@/components/app/page";
import { GeoFilterBar, useGeoFilter } from "@/components/app/filters";
import { BookingTable } from "@/components/app/booking-table";
import { ViewChips } from "@/components/app/views";
import { BookingRef, SessionTime, LocationCell } from "@/components/app/bits";
import { AssignDialog } from "@/components/app/booking-dialogs";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { StatusOf } from "@/components/ui/status-badge";
import { useDB, useNow } from "@/data/store";
import { cancelAssignment } from "@/data/actions";
import { useQuery, useQueryText } from "@/lib/query";
import { acceptedPhotographer } from "@/domain/rules";
import { assignMeta } from "@/lib/status";
import type { Assignment } from "@/domain/types";
import { relative, rupiah } from "@/lib/format";

export default function Penugasan() {
  const { db, ix } = useDB();
  const t = useNow();
  const q = useQuery();
  const view = q.get("view", "unassigned");
  const [text, setText] = useQueryText("q");
  const geo = useGeoFilter();
  const [assignFor, setAssignFor] = React.useState<string | null>(null);
  const sl = (q.get("q") || "").toLowerCase();
  const okB = (bid: string) => { const b = ix.booking.get(bid)!; return !b.exception && geo.match(b, ix) && (!sl || b.id.toLowerCase().includes(sl) || ix.customer.get(b.customerId)!.name.toLowerCase().includes(sl)); };
  const unassigned = db.bookings.filter((b) => b.status === "scheduled" && Date.parse(b.start) > t && Date.parse(b.start) < t + 21 * 86_400_000 && okB(b.id) && !acceptedPhotographer(ix, b.id));
  const asg = (s: Assignment["status"]) => db.assignments.filter((a) => a.status === s && a.role === "photographer" && okB(a.bookingId) && Date.parse(ix.booking.get(a.bookingId)!.start) > t);
  const declined = asg("declined").filter((a) => !acceptedPhotographer(ix, a.bookingId));
  const lists = { offered: asg("offered"), declined, accepted: asg("accepted") };
  const s = db.settings.assignment;
  return (
    <Page>
      <PageHeader title="Penugasan" description="Tugaskan fotografer per sesi. Fotografer otomatis menjadi editor bawaan; editing bisa dialihkan dari panel booking.">
        <Callout tone="info" title={`Mode penugasan: ${s.mode === "auto" ? "otomatis" : "rekomendasi"}`}>Jeda perjalanan {s.travelBufferSameCityMin} menit (kota sama) / {s.travelBufferOtherCityMin} menit (beda kota), batas respons {s.acceptDeadlineHours} jam. <Link href="/pengaturan/penugasan" className="font-medium underline">Ubah aturan</Link></Callout>
        <ViewChips value={view} onChange={(v) => q.set({ view: v === "unassigned" ? null : v })} views={[{ id: "unassigned", label: "Belum ada fotografer (21 hari)", count: unassigned.length, tone: "danger" }, { id: "offered", label: "Menunggu respons", count: lists.offered.length, tone: "warning" }, { id: "declined", label: "Ditolak, perlu pengganti", count: declined.length, tone: "danger" }, { id: "accepted", label: "Diterima (mendatang)", count: lists.accepted.length }]} />
        <Toolbar><SearchInput value={text} onChange={setText} placeholder="Cari ID atau pelanggan" /><GeoFilterBar /></Toolbar>
      </PageHeader>
      {view === "unassigned" ? (
        <BookingTable rows={unassigned} label="Sesi tanpa fotografer" bulk={["assign", "tag"]} cols={["id", "session", "location", "package", "customer", "photographer", "payment"]} />
      ) : (
        <DataTable<Assignment> label="Penugasan" rows={lists[view as keyof typeof lists]} getId={(a) => a.id} initialSort={{ id: "s", dir: "asc" }}
          columns={[
            { id: "bk", header: "Booking", cell: (a) => <BookingRef id={a.bookingId} />, sort: (a) => a.bookingId, hideable: false },
            { id: "s", header: "Sesi (lokal)", cell: (a) => <SessionTime b={ix.booking.get(a.bookingId)!} />, sort: (a) => ix.booking.get(a.bookingId)!.start },
            { id: "l", header: "Lokasi", cell: (a) => <LocationCell locationId={ix.booking.get(a.bookingId)!.locationId} address={ix.booking.get(a.bookingId)!.customAddress} /> },
            { id: "f", header: "Freelancer", cell: (a) => <span className="block"><span className="block font-medium">{ix.fl.get(a.freelancerId)!.name}</span><span className="text-xs text-ink-muted">{a.source === "auto" ? "otomatis" : "manual"} · fee {rupiah(a.fee)}</span></span>, sort: (a) => ix.fl.get(a.freelancerId)!.name },
            { id: "st", header: "Status", cell: (a) => <span className="flex flex-col gap-0.5"><StatusOf meta={assignMeta[a.status]} />{a.status === "declined" && a.declineReason ? <span className="text-2xs text-ink-muted">Alasan: {a.declineReason}</span> : null}{a.status === "offered" ? <span className={Date.parse(a.respondBy) - t < 12 * 3600_000 ? "text-2xs font-medium text-danger-fg" : "text-2xs text-ink-muted"}>batas {relative(a.respondBy, t)}</span> : null}</span> },
            { id: "act", header: "", hideable: false, cell: (a) => a.status === "offered" ? (
              <span className="flex gap-1"><Button size="sm" variant="ghost" asChild><Link href={`/portal?as=${a.freelancerId}`} target="_blank">Portal freelancer</Link></Button><Button size="sm" variant="ghost" onClick={() => { const r = cancelAssignment(a.id, "Tarik penawaran"); r.ok ? toast.success("Penawaran ditarik") : toast.error(r.message); }}>Tarik</Button></span>
            ) : a.status === "declined" ? <Button size="sm" variant="primary" onClick={() => setAssignFor(a.bookingId)}>Cari pengganti</Button> : <Button size="sm" variant="ghost" onClick={() => { const r = cancelAssignment(a.id, "Dibatalkan admin"); r.ok ? toast.success(r.message) : toast.error(r.message); }}>Batalkan</Button> },
          ]} />
      )}
      {assignFor ? <AssignDialog id={assignFor} role="photographer" open onOpenChange={(o) => !o && setAssignFor(null)} /> : null}
    </Page>
  );
}
