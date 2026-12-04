"use client";
/** Tabel booking yang dipakai ulang di Semua Booking, Proyek, Editing, Pengiriman, dll. */
import * as React from "react";
import { toast } from "sonner";
import { ArrowRightLeft, Bell, ChevronDown, Copy, CreditCard, Download, Eye, Flag, FolderOpen, MessageSquare, MoreHorizontal, Tag as TagIcon, UserPlus } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import Link from "next/link";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { StatusBadge, StatusOf } from "@/components/ui/status-badge";
import type { Booking } from "@/domain/types";
import { TZ_LABEL } from "@/domain/types";
import { useDB, now } from "@/data/store";
import { applyTransition } from "@/data/actions";
import { acceptedPhotographer, editorOf, outstanding, WORK_FLOW, WORK_LABEL, canTransition, bookingConflicts } from "@/domain/rules";
import { exceptionMeta, paymentMeta, workMeta, folderMeta } from "@/lib/status";
import { dateTime, dayLabel, rupiah, sessionRange, relative } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";
import { openBooking, useOpenBooking } from "./booking-drawer";
import { BookingRef, LocationCell, Tag } from "./bits";
import { BulkBar } from "./views";
import { AutoAssignDialog, PriorityDialog, ReminderDialog, StatusDialog, TagDialog, AssignDialog } from "./booking-dialogs";

export type BookingCol = "booking" | "locpkg" | "folder" | "actions" | "id" | "customer" | "package" | "location" | "session" | "bookedAt" | "status" | "payment" | "due" | "photographer" | "editor" | "editingDue" | "files" | "tags" | "total" | "conflict";

function InlineStatus({ b }: { b: Booking }) {
  const { db, ix } = useDB();
  if (b.exception) return <StatusOf meta={exceptionMeta[b.exception]} />;
  const t = now();
  return (
    <Combobox size="sm" value={b.status} aria-label={`Status ${b.id}`} className="h-6 border-transparent bg-transparent px-1 shadow-none hover:border-line-strong"
      onChange={(v) => { if (v === b.status) return; const r = applyTransition([b.id], v as Booking["status"]); r.done.length ? toast.success(`${b.id}: ${WORK_LABEL[v as Booking["status"]]}`) : toast.error(r.failed[0]!.reason); }}
      options={WORK_FLOW.map((s) => { const c = s === b.status ? { ok: true as const } : canTransition(db, ix, b, s, t); return { value: s, label: workMeta[s].label, disabled: c.ok ? false as const : c.reason }; })}
      renderOption={(o) => <StatusOf meta={workMeta[o.value as Booking["status"]]} />}
    />
  );
}

export function useBookingColumns(cols: BookingCol[]): { columns: Column<Booking>[]; dialog: React.ReactNode } {
  const { db, ix } = useDB();
  const [assign, setAssign] = React.useState<{ id: string; replace?: string } | null>(null);
  const t = now();
  const all: Record<BookingCol, Column<Booking>> = {
    id: { id: "id", header: "Booking", cell: (b) => <span className="flex items-center gap-1.5"><BookingRef id={b.id} />{b.priority ? <Flag className="size-3 text-danger-fg" aria-label="Prioritas" /> : null}</span>, sort: (b) => b.id, hideable: false },
    customer: { id: "customer", header: "Pelanggan", cell: (b) => { const c = ix.customer.get(b.customerId)!; return <span className="block max-w-[180px]"><span className="block truncate font-medium">{c.name}</span><span className="block text-xs text-ink-muted">{c.phone}</span></span>; }, sort: (b) => ix.customer.get(b.customerId)!.name },
    package: { id: "package", header: "Paket", cell: (b) => { const p = ix.pkg.get(b.packageId)!; return <span className="block max-w-[180px]"><span className="block truncate">{p.name}</span><span className="block text-xs text-ink-muted">{p.service}{b.eventId ? " · event" : ""}</span></span>; }, sort: (b) => ix.pkg.get(b.packageId)!.name },
    location: { id: "location", header: "Lokasi", cell: (b) => <LocationCell locationId={b.locationId} address={b.customAddress} />, sort: (b) => ix.loc.get(b.locationId)!.name },
    session: { id: "session", header: "Sesi (waktu lokal)", cell: (b) => { const tz = ix.region.get(ix.loc.get(b.locationId)!.regionId)!.tz; return <span className="block tabular"><span className="block">{dayLabel(b.start, tz)}</span><span className="block text-xs text-ink-muted">{sessionRange(b.start, b.end, tz)}</span></span>; }, sort: (b) => b.start },
    bookedAt: { id: "bookedAt", header: "Dipesan", cell: (b) => <span className="tabular text-ink-muted">{dateTime(b.bookedAt)}</span>, sort: (b) => b.bookedAt },
    status: { id: "status", header: "Status pekerjaan", cell: (b) => <InlineStatus b={b} />, sort: (b) => (b.exception ? 99 : WORK_FLOW.indexOf(b.status)) },
    payment: { id: "payment", header: "Pembayaran", cell: (b) => { const pend = (ix.txByBooking.get(b.id) ?? []).some((x) => x.status === "processing"); return <span className="flex items-center gap-1"><StatusOf meta={paymentMeta[b.payment]} />{pend ? <StatusBadge tone="warning">Cek bukti</StatusBadge> : null}</span>; }, sort: (b) => b.payment },
    due: { id: "due", header: "Sisa tagihan", align: "right", cell: (b) => { const r = outstanding(ix, b); const late = r > 0 && !b.exception && Date.parse(b.finalDue) < t; return r > 0 ? <span className={late ? "font-medium text-danger-fg" : ""}>{rupiah(r)}{late ? <span className="block text-2xs">lewat tenggat</span> : null}</span> : <span className="text-ink-subtle">—</span>; }, sort: (b) => outstanding(ix, b) },
    photographer: { id: "photographer", header: "Fotografer", cell: (b) => {
      const list = (ix.assignmentsByBooking.get(b.id) ?? []).filter((a) => a.role === "photographer" && (a.status === "accepted" || a.status === "offered"));
      const editable = !b.exception && b.status === "scheduled";
      if (!list.length) return editable ? <Button size="sm" variant="secondary" className="h-6" onClick={() => setAssign({ id: b.id })}><UserPlus />Tugaskan</Button> : <span className="text-ink-subtle">—</span>;
      return <span className="flex max-w-[190px] flex-col gap-0.5">{list.map((a) => editable ? (
        <button key={a.id} type="button" onClick={() => setAssign({ id: b.id, replace: a.id })} aria-label={`Ganti fotografer ${ix.fl.get(a.freelancerId)!.name}`}
          className="inline-flex h-6 items-center gap-1 rounded-sm border border-line-strong bg-surface pl-1.5 pr-1 text-left text-xs hover:border-ink-subtle">
          <span className="truncate">{ix.fl.get(a.freelancerId)!.name}</span>{a.status === "offered" ? <span className="text-2xs text-warning-fg">menunggu</span> : null}<ChevronDown className="ml-auto size-3 shrink-0 text-ink-subtle" />
        </button>) : <span key={a.id} className="truncate">{ix.fl.get(a.freelancerId)!.name}</span>)}</span>;
    }, sort: (b) => { const a = acceptedPhotographer(ix, b.id); return a ? ix.fl.get(a.freelancerId)!.name : ""; } },
    booking: { id: "booking", header: "Pelanggan · Booking", hideable: false, cell: (b) => { const c = ix.customer.get(b.customerId)!; return <span className="block max-w-[200px]"><button type="button" onClick={() => openBooking(b.id)} className="block max-w-full truncate text-left font-medium text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink">{c.name}</button><span className="flex items-center gap-1 font-mono text-2xs text-ink-muted">{b.id}{b.priority ? <Flag className="size-3 text-danger-fg" aria-label="Prioritas" /> : null}</span></span>; }, sort: (b) => ix.customer.get(b.customerId)!.name },
    locpkg: { id: "locpkg", header: "Lokasi · Paket", cell: (b) => { const l = ix.loc.get(b.locationId)!; return <span className="block max-w-[230px]"><span className="block truncate" title={b.customAddress}>{b.customAddress ?? l.name}</span><span className="block truncate text-xs text-ink-muted">{ix.region.get(l.regionId)!.city} · {ix.pkg.get(b.packageId)!.name}</span></span>; }, sort: (b) => ix.loc.get(b.locationId)!.name },
    folder: { id: "folder", header: "Folder", cell: (b) => { const f = ix.folder.get(b.id); if (!f) return <span className="text-ink-subtle">—</span>; return <button type="button" onClick={() => openBooking(b.id, "folder")} className="inline-flex items-center gap-1 text-xs hover:underline">{f.status === "ok" ? <FolderOpen className="size-3.5 text-ink-subtle" /> : null}{f.status === "ok" ? <span className="text-ink-muted">{f.counts.raw}/{f.counts.edited} file</span> : <StatusOf meta={folderMeta[f.status]} />}</button>; }, sort: (b) => ix.folder.get(b.id)?.status ?? "" },
    actions: { id: "actions", header: "", hideable: false, cell: (b) => <RowMenu b={b} onAssign={() => setAssign({ id: b.id })} /> },
    editor: { id: "editor", header: "Editor", cell: (b) => { const e = editorOf(ix, b.id); return e ? <span className="truncate">{ix.fl.get(e.freelancerId)!.name}{e.role === "editor" ? <span className="ml-1 text-2xs text-ink-muted">(alih)</span> : null}</span> : <span className="text-ink-subtle">—</span>; }, sort: (b) => { const e = editorOf(ix, b.id); return e ? ix.fl.get(e.freelancerId)!.name : ""; } },
    editingDue: { id: "editingDue", header: "Deadline editing", cell: (b) => { if (!b.editingDue) return "—"; const late = Date.parse(b.editingDue) < t && b.status !== "delivered" && b.status !== "editing_done"; return <span className={late ? "font-medium text-danger-fg" : "tabular"}>{dateTime(b.editingDue).replace(/ \d\d\.\d\d$/, "")}<span className="block text-2xs">{relative(b.editingDue, t)}</span></span>; }, sort: (b) => b.editingDue ?? "" },
    files: { id: "files", header: "File (mentah / edit)", align: "right", cell: (b) => <span className="tabular">{b.rawFiles} / {b.editedFiles}</span>, sort: (b) => b.rawFiles },
    tags: { id: "tags", header: "Label", cell: (b) => <span className="flex gap-1">{b.tags.map((g) => <Tag key={g}>{g}</Tag>)}</span>, defaultHidden: true },
    total: { id: "total", header: "Total", align: "right", cell: (b) => rupiah(b.price.total), sort: (b) => b.price.total, defaultHidden: true },
    conflict: { id: "conflict", header: "Konflik", cell: (b) => { const c = bookingConflicts(db, ix, b); return c.length ? <StatusBadge tone={c.some((x) => x.kind === "overlap") ? "danger" : "warning"}>{c[0]!.kind === "overlap" ? "Bentrok" : "Jeda kurang"}</StatusBadge> : null; } },
  };
  return { columns: cols.map((c) => all[c]), dialog: assign ? <AssignDialog id={assign.id} replace={assign.replace} role="photographer" open onOpenChange={(o) => !o && setAssign(null)} /> : null };
}

function RowMenu({ b, onAssign }: { b: Booking; onAssign: () => void }) {
  const { db, ix } = useDB();
  const rest = outstanding(ix, b);
  const active = !b.exception;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><IconButton size="sm" label={`Tindakan ${b.id}`} icon={<MoreHorizontal />} /></DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem icon={<Eye />} onSelect={() => openBooking(b.id)}>Lihat detail</DropdownMenuItem>
        {active && b.status === "scheduled" ? <DropdownMenuItem icon={<UserPlus />} onSelect={onAssign}>Tugaskan fotografer</DropdownMenuItem> : null}
        {active ? <DropdownMenuItem icon={<ArrowRightLeft />} onSelect={() => openBooking(b.id, "sesi")}>Reschedule / ubah status</DropdownMenuItem> : null}
        <DropdownMenuItem icon={<CreditCard />} onSelect={() => openBooking(b.id, "pembayaran")}>{rest > 0 && active ? "Catat / verifikasi pelunasan" : "Lihat pembayaran"}</DropdownMenuItem>
        <DropdownMenuItem icon={<FolderOpen />} onSelect={() => openBooking(b.id, "folder")}>Kelola folder</DropdownMenuItem>
        <DropdownMenuItem icon={<Copy />} disabled={b.trackingRevoked} onSelect={() => void navigator.clipboard?.writeText(`https://${db.settings.business.domain}/t/${b.trackingToken}`).then(() => toast.success("Link tracking disalin"))}>Salin link tracking</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem icon={<MessageSquare />} asChild><Link href={`/inbox?customer=${b.customerId}`}>Buka Customer Inbox</Link></DropdownMenuItem>
        <DropdownMenuItem icon={<Eye />} onSelect={() => openBooking(b.id, "aktivitas")}>Riwayat aktivitas</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

type Bulk = "status" | "assign" | "tag" | "priority" | "reminder";

export function BookingTable({ rows, cols, label, bulk = ["status", "assign", "tag", "priority", "reminder"], storageKey, initialSort = { id: "session", dir: "asc" }, exportName = "booking" }: {
  rows: Booking[]; cols: BookingCol[]; label: string; bulk?: Bulk[]; storageKey?: string; initialSort?: { id: string; dir: "asc" | "desc" }; exportName?: string;
}) {
  const { ix } = useDB();
  const [sel, setSel] = React.useState<Set<string>>(new Set());
  const [dlg, setDlg] = React.useState<Bulk | null>(null);
  const ran = React.useRef(false);
  const open = useOpenBooking();
  const { columns, dialog } = useBookingColumns(cols);
  const ids = Array.from(sel);
  React.useEffect(() => { setSel((s) => { const valid = new Set(rows.map((r) => r.id)); const n = new Set(Array.from(s).filter((x) => valid.has(x))); return n.size === s.size ? s : n; }); }, [rows]);
  const exportRows = (list: Booking[]) => downloadCsv(`${exportName}-${new Date().toISOString().slice(0, 10)}.csv`,
    ["Booking", "Pelanggan", "Telepon", "Paket", "Lokasi", "Kota", "Zona", "Sesi lokal", "Dipesan (WIB)", "Status", "Pembayaran", "Total", "Sisa"],
    list.map((b) => { const l = ix.loc.get(b.locationId)!; const r = ix.region.get(l.regionId)!; const c = ix.customer.get(b.customerId)!; return [b.id, c.name, c.phone, ix.pkg.get(b.packageId)!.name, l.name, r.city, TZ_LABEL[r.tz], `${dayLabel(b.start, r.tz)} ${sessionRange(b.start, b.end, r.tz)}`, dateTime(b.bookedAt), b.exception ? exceptionMeta[b.exception].label : workMeta[b.status].label, paymentMeta[b.payment].label, b.price.total, outstanding(ix, b)]; }));
  return (
    <div className="flex flex-col gap-2">
      <BulkBar count={sel.size} onClear={() => setSel(new Set())}>
        {bulk.includes("status") ? <Button size="sm" onClick={() => setDlg("status")}><ArrowRightLeft />Ubah status</Button> : null}
        {bulk.includes("assign") ? <Button size="sm" onClick={() => setDlg("assign")}><UserPlus />Tugaskan otomatis</Button> : null}
        {bulk.includes("reminder") ? <Button size="sm" onClick={() => setDlg("reminder")}><Bell />Pengingat pelunasan</Button> : null}
        {bulk.includes("priority") ? <Button size="sm" onClick={() => setDlg("priority")}><Flag />Prioritas</Button> : null}
        {bulk.includes("tag") ? <Button size="sm" onClick={() => setDlg("tag")}><TagIcon />Label</Button> : null}
        <Button size="sm" onClick={() => exportRows(rows.filter((r) => sel.has(r.id)))}><Download />Ekspor CSV</Button>
      </BulkBar>
      <DataTable label={label} rows={rows} columns={columns} getId={(b) => b.id} selection={sel} onSelectionChange={setSel} onRowClick={(b) => openBooking(b.id)} activeId={open.id} initialSort={initialSort} storageKey={storageKey}
        rowTone={(b) => (b.priority ? "danger" : undefined)} />
      <div className="flex justify-end"><Button size="sm" variant="ghost" onClick={() => exportRows(rows)}><Download />Ekspor {rows.length.toLocaleString("id-ID")} baris (CSV)</Button></div>
      {dialog}
      <StatusDialog ids={ids} open={dlg === "status"} onOpenChange={(o) => { if (!o) { setDlg(null); if (ran.current) setSel(new Set()); ran.current = false; } }} onDone={() => { ran.current = true; }} />
      <AutoAssignDialog ids={ids} open={dlg === "assign"} onOpenChange={(o) => { if (!o) { setDlg(null); if (ran.current) setSel(new Set()); ran.current = false; } }} onDone={() => { ran.current = true; }} />
      <TagDialog ids={ids} open={dlg === "tag"} onOpenChange={(o) => { if (!o) { setDlg(null); if (ran.current) setSel(new Set()); ran.current = false; } }} onDone={() => { ran.current = true; }} />
      <PriorityDialog ids={ids} open={dlg === "priority"} onOpenChange={(o) => { if (!o) { setDlg(null); if (ran.current) setSel(new Set()); ran.current = false; } }} onDone={() => { ran.current = true; }} />
      <ReminderDialog ids={ids} open={dlg === "reminder"} onOpenChange={(o) => { if (!o) { setDlg(null); if (ran.current) setSel(new Set()); ran.current = false; } }} onDone={() => { ran.current = true; }} />
    </div>
  );
}
