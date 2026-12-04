"use client";
import * as React from "react";
import { toast } from "sonner";
import { CheckCircle2, RotateCcw } from "lucide-react";
import { Page, PageHeader, SearchInput, Toolbar } from "@/components/app/page";
import { BookingTable } from "@/components/app/booking-table";
import { GeoFilterBar, useGeoFilter } from "@/components/app/filters";
import { ViewChips } from "@/components/app/views";
import { VIEWS, viewMatch, type ViewId } from "@/components/app/booking-views";
import { openBooking } from "@/components/app/booking-drawer";
import { LocationCell, SessionTime } from "@/components/app/bits";
import { Combobox } from "@/components/ui/combobox";
import { Tabs, TabList, TabPanel } from "@/components/ui/tabs";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Callout } from "@/components/ui/callout";
import { useDB, useDerived, useNow } from "@/data/store";
import { resolveLatePayment } from "@/data/actions";
import { useQuery, useQueryText } from "@/lib/query";
import { WORK_FLOW } from "@/domain/rules";
import { workMeta, paymentMeta, folderMeta } from "@/lib/status";
import { DateRange } from "@/components/ui/date-range";
import { dateTime, relative, rupiah } from "@/lib/format";
import type { Reservation } from "@/domain/types";

export default function BookingPage() {
  const { db, ix } = useDB();
  const t = useNow();
  const q = useQuery();
  const [text, setText] = useQueryText("q");
  const view = (q.get("view", "all") as ViewId);
  const tab = q.get("tab", "aktif");
  const status = q.getList("status"), pay = q.getList("pay"), svc = q.getList("svc"), fl = q.getList("fl"), fold = q.getList("folder"), pk = q.getList("pkg");
  const late = q.get("late"), bFrom = q.get("bfrom"), bTo = q.get("bto"), sFrom = q.get("sfrom"), sTo = q.get("sto");
  const geo = useGeoFilter();
  React.useEffect(() => { const id = q.get("id"); if (id) openBooking(id); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const base = useDerived((db2, ix2) => db2.bookings.filter((b) => geo.match(b, ix2)), [geo.match]);
  const counts = useDerived((db2, ix2) => Object.fromEntries(VIEWS.map((v) => [v.id, base.filter((b) => viewMatch(v.id, b, db2, ix2, t)).length])), [base, Math.floor(t / 60000)]);
  const rows = React.useMemo(() => {
    const s = (q.get("q") || "").toLowerCase();
    return base.filter((b) => {
      if (!viewMatch(view, b, db, ix, t)) return false;
      if (status.length && !status.includes(b.status)) return false;
      if (pay.length && !pay.includes(b.payment)) return false;
      if (svc.length && !svc.includes(ix.pkg.get(b.packageId)!.service)) return false;
      if (pk.length && !pk.includes(b.packageId)) return false;
      if (fl.length && !(ix.assignmentsByBooking.get(b.id) ?? []).some((a) => fl.includes(a.freelancerId) && a.status !== "cancelled" && a.status !== "declined")) return false;
      if (fold.length && !fold.includes(ix.folder.get(b.id)?.status ?? "none")) return false;
      if (late && !((b.editingDue && Date.parse(b.editingDue) < t && (b.status === "editing" || b.status === "editing_queue")) || (Date.parse(b.finalDue) < t && b.payment !== "paid" && !b.exception))) return false;
      if (bFrom && b.bookedAt < bFrom) return false;
      if (bTo && b.bookedAt.slice(0, 10) > bTo) return false;
      if (sFrom && b.start < sFrom) return false;
      if (sTo && b.start.slice(0, 10) > sTo) return false;
      if (s) { const c = ix.customer.get(b.customerId)!; if (!(b.id.toLowerCase().includes(s) || c.name.toLowerCase().includes(s) || c.phone.includes(s))) return false; }
      return true;
    });
  }, [base, view, status.join(), pay.join(), svc.join(), pk.join(), fl.join(), fold.join(), late, bFrom, bTo, sFrom, sTo, q.get("q"), db, ix, t]); // eslint-disable-line react-hooks/exhaustive-deps

  const rsv = db.reservations;
  const latePay = rsv.filter((r) => r.status === "late_payment");
  const anyFilter = status.length || pay.length || svc.length || text || fl.length || fold.length || pk.length || late || bFrom || bTo || sFrom || sTo;

  return (
    <Page>
      <PageHeader title="Semua Booking" description="Hanya booking yang DP/pembayarannya sudah diterima atau diverifikasi. Reservasi checkout yang belum dibayar ada di tab terpisah dan tidak mengunci jadwal operasional." />
      <Tabs value={tab} onValueChange={(v) => q.set({ tab: v === "aktif" ? null : v })}>
        <TabList variant="underline" items={[{ value: "aktif", label: "Booking", count: db.bookings.length }, { value: "reservasi", label: "Reservasi checkout", count: rsv.filter((r) => r.status === "pending" || r.status === "late_payment").length }]} />
        <TabPanel value="aktif" className="mt-4 flex flex-col gap-3 outline-none">
          <ViewChips views={VIEWS.map((v) => ({ ...v, count: counts[v.id] }))} value={view} onChange={(v) => q.set({ view: v === "all" ? null : v })} />
          <Toolbar>
            <SearchInput value={text} onChange={setText} placeholder="Cari ID, nama, atau nomor HP" />
            <GeoFilterBar />
            <Combobox multiple label="Status" value={status} onChange={(v) => q.set({ status: v })} options={WORK_FLOW.map((s) => ({ value: s, label: workMeta[s].label }))} />
            <Combobox multiple label="Pembayaran" value={pay} onChange={(v) => q.set({ pay: v })} options={Object.entries(paymentMeta).map(([k, m]) => ({ value: k, label: m.label }))} />
            <Combobox multiple label="Layanan" value={svc} onChange={(v) => q.set({ svc: v })} options={Array.from(new Set(db.packages.map((p) => p.service))).map((s) => ({ value: s, label: s }))} />
            <Combobox multiple label="Paket" value={pk} onChange={(v) => q.set({ pkg: v })} options={db.packages.map((p) => ({ value: p.id, label: p.name, hint: p.service }))} />
            <Combobox multiple label="Freelancer" value={fl} onChange={(v) => q.set({ fl: v })} searchPlaceholder="Cari freelancer…" options={db.freelancers.map((f) => ({ value: f.id, label: f.name, group: ix.region.get(f.regionId)!.city }))} contentClassName="min-w-[300px]" />
            <Combobox multiple label="Folder" value={fold} onChange={(v) => q.set({ folder: v })} options={Object.entries(folderMeta).map(([k, m]) => ({ value: k, label: m.label }))} />
            <Combobox label="Keterlambatan" value={late ?? ""} clearable onChange={(v) => q.set({ late: v })} options={[{ value: "1", label: "Editing atau pelunasan terlambat" }]} />
            <DateRange label="Waktu booking" from={bFrom} to={bTo} onChange={(f, tt) => q.set({ bfrom: f, bto: tt })} />
            <DateRange label="Tanggal sesi" from={sFrom} to={sTo} onChange={(f, tt) => q.set({ sfrom: f, sto: tt })} />
            {anyFilter ? <Button variant="ghost" onClick={() => { setText(""); q.set({ status: null, pay: null, svc: null, q: null, fl: null, folder: null, pkg: null, late: null, bfrom: null, bto: null, sfrom: null, sto: null }); }}><RotateCcw />Reset filter</Button> : null}
          </Toolbar>
          <BookingTable rows={rows} label="Daftar booking" storageKey="booking" initialSort={view === "all" || view === "delivered" || view === "inactive" ? { id: "session", dir: "desc" } : { id: "session", dir: "asc" }} cols={["booking", "locpkg", "bookedAt", "session", "photographer", "payment", "status", "folder", "editingDue", "due", "tags", "total", "actions"]} />
        </TabPanel>
        <TabPanel value="reservasi" className="mt-4 flex flex-col gap-3 outline-none">
          {latePay.length ? <Callout tone="warning" title={`${latePay.length} pembayaran masuk setelah reservasi kedaluwarsa`}>Tidak dikonfirmasi otomatis. Periksa ketersediaan slot, lalu buat booking atau refund.</Callout> : null}
          <DataTable<Reservation> label="Reservasi belum dibayar" rows={rsv} getId={(r) => r.id} initialSort={{ id: "exp", dir: "asc" }}
            rowTone={(r) => (r.status === "late_payment" ? "danger" : undefined)}
            columns={[
              { id: "id", header: "Reservasi", cell: (r) => <span className="font-mono text-xs font-medium">{r.id}</span>, sort: (r) => r.id },
              { id: "c", header: "Calon pelanggan", cell: (r) => <span><span className="block font-medium">{r.customerName}</span><span className="text-xs text-ink-muted">{r.phone}</span></span> },
              { id: "p", header: "Paket", cell: (r) => ix.pkg.get(r.packageId)!.name },
              { id: "l", header: "Lokasi", cell: (r) => <LocationCell locationId={r.locationId} address={r.customAddress} /> },
              { id: "s", header: "Slot diminta", cell: (r) => <SessionTime b={{ start: r.start, end: r.end, locationId: r.locationId } as never} />, sort: (r) => r.start },
              { id: "a", header: "Dibayar", align: "right", cell: (r) => <span>{rupiah(r.amount)}<span className="block text-xs text-ink-muted">{r.payFull ? "Lunas" : "DP"}</span></span> },
              { id: "exp", header: "Batas bayar", cell: (r) => <span className="tabular">{dateTime(r.expiresAt)} WIB<span className="block text-xs text-ink-muted">{relative(r.expiresAt, t)}</span></span>, sort: (r) => r.expiresAt },
              { id: "st", header: "Status", cell: (r) => r.status === "pending" ? <StatusBadge tone="neutral">Menunggu bayar</StatusBadge> : r.status === "expired" ? <StatusBadge tone="neutral">Kedaluwarsa</StatusBadge> : r.status === "paid" ? <span className="flex flex-col gap-0.5"><StatusBadge tone="success">Dibayar</StatusBadge>{r.bookingId ? <a href={`/booking?id=${r.bookingId}`} className="font-mono text-xs text-ink-muted underline">{r.bookingId}</a> : null}</span> : <StatusBadge tone="danger">Bayar setelah kedaluwarsa</StatusBadge>, sort: (r) => r.status },
              { id: "src", header: "Sumber", cell: (r) => r.source === "website" ? "Website" : "Admin" },
              { id: "act", header: "", hideable: false, cell: (r) => r.status === "late_payment" ? (
                <span className="flex gap-1.5">
                  <Button size="sm" variant="primary" onClick={() => { const x = resolveLatePayment(r.id, "confirm"); x.ok ? toast.success(x.message) : toast.error(x.message); }}><CheckCircle2 />Buat booking</Button>
                  <Button size="sm" onClick={() => { const x = resolveLatePayment(r.id, "refund"); x.ok ? toast.success(x.message) : toast.error(x.message); }}>Refund</Button>
                </span>
              ) : null },
            ]} />
        </TabPanel>
      </Tabs>
    </Page>
  );
}
