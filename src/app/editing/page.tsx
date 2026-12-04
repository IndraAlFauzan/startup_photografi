"use client";
import * as React from "react";
import { Page, PageHeader, Toolbar, SearchInput, StatStrip } from "@/components/app/page";
import { GeoFilterBar, useGeoFilter } from "@/components/app/filters";
import { BookingTable } from "@/components/app/booking-table";
import { ViewChips } from "@/components/app/views";
import { Combobox } from "@/components/ui/combobox";
import { useDerived, useNow } from "@/data/store";
import { useQuery, useQueryText } from "@/lib/query";
import { editorOf } from "@/domain/rules";

type V = "queue" | "editing" | "late" | "soon" | "priority" | "done";
export default function Editing() {
  const t = useNow();
  const q = useQuery();
  const view = q.get("view", "queue") as V;
  const ed = q.get("editor");
  const [text, setText] = useQueryText("q");
  const geo = useGeoFilter();
  const d = useDerived((db, ix) => {
    const base = db.bookings.filter((b) => !b.exception && geo.match(b, ix) && (!ed || editorOf(ix, b.id)?.freelancerId === ed));
    const inEd = (b: typeof base[number]) => b.status === "editing" || b.status === "editing_queue";
    const late = (b: typeof base[number]) => inEd(b) && !!b.editingDue && Date.parse(b.editingDue) < t;
    const soon = (b: typeof base[number]) => inEd(b) && !!b.editingDue && Date.parse(b.editingDue) >= t && Date.parse(b.editingDue) - t < 2 * 86_400_000;
    const f: Record<V, (b: typeof base[number]) => boolean> = { queue: (b) => b.status === "editing_queue" || (b.status === "session_done" && b.rawFiles > 0), editing: (b) => b.status === "editing", late, soon, priority: (b) => inEd(b) && b.priority, done: (b) => b.status === "editing_done" };
    const counts = Object.fromEntries(Object.entries(f).map(([k, fn]) => [k, base.filter(fn).length])) as Record<V, number>;
    const sl = (q.get("q") || "").toLowerCase();
    const rows = base.filter(f[view]).filter((b) => !sl || b.id.toLowerCase().includes(sl) || ix.customer.get(b.customerId)!.name.toLowerCase().includes(sl));
    const editors = Array.from(new Set(db.bookings.filter((b) => !b.exception && inEd(b)).map((b) => editorOf(ix, b.id)?.freelancerId).filter(Boolean) as string[])).map((id) => ({ value: id, label: ix.fl.get(id)!.name, hint: String(db.bookings.filter((b) => inEd(b) && editorOf(ix, b.id)?.freelancerId === id).length) }));
    return { counts, rows, editors };
  }, [view, ed, geo.match, q.get("q"), Math.floor(t / 60000)]);
  return (
    <Page>
      <PageHeader title="Antrean Editing" description="Editor bawaan adalah fotografer sesi. Urutkan berdasarkan deadline; tandai prioritas atau alihkan editing dari panel booking.">
        <StatStrip items={[{ label: "Antrean", value: d.counts.queue, onClick: () => q.set({ view: null }) }, { label: "Dalam editing", value: d.counts.editing, onClick: () => q.set({ view: "editing" }) }, { label: "Terlambat", value: d.counts.late, tone: d.counts.late ? "danger" : undefined, onClick: () => q.set({ view: "late" }) }, { label: "Deadline ≤ 2 hari", value: d.counts.soon, tone: d.counts.soon ? "warning" : undefined, onClick: () => q.set({ view: "soon" }) }]} />
        <ViewChips value={view} onChange={(v) => q.set({ view: v === "queue" ? null : v })} views={[{ id: "queue", label: "Antrean", count: d.counts.queue }, { id: "editing", label: "Dalam editing", count: d.counts.editing }, { id: "late", label: "Terlambat", count: d.counts.late, tone: "danger" }, { id: "soon", label: "Deadline dekat", count: d.counts.soon, tone: "warning" }, { id: "priority", label: "Prioritas", count: d.counts.priority }, { id: "done", label: "Editing selesai", count: d.counts.done }]} />
        <Toolbar>
          <SearchInput value={text} onChange={setText} placeholder="Cari ID atau pelanggan" />
          <Combobox label="Editor" value={ed ?? ""} onChange={(v) => q.set({ editor: v })} options={d.editors} clearable className="max-w-[240px]" />
          <GeoFilterBar showEvent={false} />
        </Toolbar>
      </PageHeader>
      <BookingTable rows={d.rows} label="Antrean editing" storageKey="editing" initialSort={{ id: "editingDue", dir: "asc" }} bulk={["status", "priority", "tag"]}
        cols={["booking", "locpkg", "session", "photographer", "editor", "files", "editingDue", "folder", "status", "actions"]} />
    </Page>
  );
}
