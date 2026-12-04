"use client";
import * as React from "react";
import { Page, PageHeader, Toolbar, SearchInput } from "@/components/app/page";
import { GeoFilterBar, useGeoFilter } from "@/components/app/filters";
import { BookingTable } from "@/components/app/booking-table";
import { ViewChips } from "@/components/app/views";
import { useDerived } from "@/data/store";
import { useQuery, useQueryText } from "@/lib/query";
import { WORK_FLOW } from "@/domain/rules";
import { workMeta } from "@/lib/status";
import type { WorkStatus } from "@/domain/types";

/** Proyek foto = booking dilihat dari alur pekerjaan: Terjadwal → … → Foto dikirim. Pengecualian dipisah. */
export default function Proyek() {
  const q = useQuery();
  const status = q.get("status", "scheduled") as WorkStatus | "exception";
  const [text, setText] = useQueryText("q");
  const geo = useGeoFilter();
  const d = useDerived((db, ix) => {
    const scoped = db.bookings.filter((b) => geo.match(b, ix));
    const counts = Object.fromEntries(WORK_FLOW.map((s) => [s, scoped.filter((b) => !b.exception && b.status === s).length])) as Record<WorkStatus, number>;
    const sl = (q.get("q") || "").toLowerCase();
    const rows = scoped.filter((b) => (status === "exception" ? !!b.exception : !b.exception && b.status === status) && (!sl || b.id.toLowerCase().includes(sl) || ix.customer.get(b.customerId)!.name.toLowerCase().includes(sl)));
    return { counts, rows, exc: scoped.filter((b) => b.exception).length };
  }, [status, geo.match, q.get("q")]);
  return (
    <Page>
      <PageHeader title="Proyek Foto" description="Setiap booking adalah satu proyek dengan alur tetap. Perpindahan tahap divalidasi (mis. foto hanya dikirim bila editing selesai, folder siap, dan pelanggan lunas). Pembatalan & tidak hadir ditangani terpisah.">
        <ViewChips value={status} onChange={(v) => q.set({ status: v })} label="Tahap" views={[...WORK_FLOW.map((s) => ({ id: s, label: workMeta[s].label, count: d.counts[s] })), { id: "exception" as const, label: "Pengecualian", count: d.exc }]} />
        <Toolbar><SearchInput value={text} onChange={setText} placeholder="Cari ID atau pelanggan" /><GeoFilterBar /></Toolbar>
      </PageHeader>
      <BookingTable rows={d.rows} label={`Proyek ${status}`} storageKey="proyek" initialSort={{ id: "session", dir: status === "delivered" ? "desc" : "asc" }}
        cols={status === "scheduled" ? ["booking", "locpkg", "session", "photographer", "payment", "status", "folder", "actions"] : ["booking", "locpkg", "session", "editor", "files", "editingDue", "payment", "status", "folder", "actions"]} />
    </Page>
  );
}
