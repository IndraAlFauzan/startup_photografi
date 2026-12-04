"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Page, PageHeader, Toolbar } from "@/components/app/page";
import { GeoFilterBar, useGeoFilter } from "@/components/app/filters";
import { openBooking } from "@/components/app/booking-drawer";
import { BulkDialog } from "@/components/app/bulk-dialog";
import { AutoAssignDialog, ReminderDialog, StatusDialog } from "@/components/app/booking-dialogs";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { StatusBadge } from "@/components/ui/status-badge";
import { useDerived, useNow, getIndex } from "@/data/store";
import { retryMessages, retryFolder, type BulkCheck } from "@/data/actions";
import { buildActions, type ActionGroup, type Severity } from "@/components/app/actions-feed";
import { cn } from "@/lib/utils";

const SEV: Severity[] = ["Kritis", "Tinggi", "Normal"];
const tone = { Kritis: "danger", Tinggi: "warning", Normal: "neutral" } as const;

export default function ActionCenter() {
  const t = useNow();
  const geo = useGeoFilter();
  const groups = useDerived((db, ix) => buildActions(db, ix, t, geo.active ? (bid) => geo.match(ix.booking.get(bid)!, ix) : undefined), [Math.floor(t / 60000), geo.match, geo.active]);
  const total = groups.reduce((s, g) => s + g.items.length, 0);
  return (
    <Page>
      <PageHeader title="Action Center" description="Semua hal yang butuh keputusan, diurutkan dari yang paling berisiko. Pilih beberapa item untuk diselesaikan sekaligus — setiap item tetap divalidasi." >
        <Toolbar><GeoFilterBar showEvent={false} /></Toolbar>
      </PageHeader>
      {total === 0 ? <div className="flex flex-col items-center gap-2 rounded-lg border border-line py-16 text-center"><CheckCircle2 className="size-6 text-success-fg" /><p className="font-medium">Tidak ada yang perlu ditindaklanjuti</p></div> : null}
      {SEV.map((s) => {
        const gs = groups.filter((g) => g.severity === s && g.items.length);
        if (!gs.length) return null;
        return (
          <section key={s} className="flex flex-col gap-3">
            <h2 className="flex items-center gap-2 text-base font-semibold"><StatusBadge tone={tone[s]}>{s}</StatusBadge><span className="tabular text-sm font-normal text-ink-muted">{gs.reduce((a, g) => a + g.items.length, 0)} item</span></h2>
            <div className="grid gap-3 lg:grid-cols-2">{gs.map((g) => <GroupCard key={g.kind} g={g} />)}</div>
          </section>
        );
      })}
    </Page>
  );
}

function GroupCard({ g }: { g: ActionGroup }) {
  const [sel, setSel] = React.useState<Set<string>>(new Set());
  const [dlg, setDlg] = React.useState(false);
  const [all, setAll] = React.useState(false);
  const shown = all ? g.items : g.items.slice(0, 6);
  const ids = Array.from(sel);
  const bookingIds = g.items.filter((i) => sel.has(i.id)).map((i) => i.bookingId!).filter(Boolean);
  return (
    <div className="flex flex-col rounded-lg border border-line bg-surface">
      <div className="flex items-start gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0 flex-1"><div className="flex items-center gap-2 text-sm font-semibold">{g.title}<span className="tabular rounded-sm bg-sunken px-1.5 text-xs font-medium text-ink-muted">{g.items.length}</span></div><p className="text-xs text-ink-muted">{g.hint}</p></div>
        <Button size="sm" variant="ghost" asChild><Link href={g.href}>Buka daftar <ArrowRight /></Link></Button>
      </div>
      <ul className="flex flex-col">
        {shown.map((it) => (
          <li key={it.id} className={cn("flex items-center gap-3 border-b border-line px-4 py-2 last:border-b-0", sel.has(it.id) && "bg-info-bg")}>
            {g.bulk ? <Checkbox aria-label={`Pilih ${it.label}`} checked={sel.has(it.id)} onCheckedChange={() => { const s = new Set(sel); if (s.has(it.id)) s.delete(it.id); else s.add(it.id); setSel(s); }} /> : null}
            <div className="min-w-0 flex-1">
              {it.bookingId ? <button type="button" onClick={() => openBooking(it.bookingId!)} className="block max-w-full truncate text-left text-sm font-medium hover:underline">{it.label}</button> : <span className="block truncate text-sm font-medium">{it.label}</span>}
              <span className="block truncate text-xs text-ink-muted">{it.sub}</span>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-wrap items-center gap-2 px-4 py-2.5">
        {g.items.length > 6 ? <button type="button" className="text-xs font-medium text-ink-muted hover:text-ink" onClick={() => setAll((a) => !a)}>{all ? "Tampilkan lebih sedikit" : `Tampilkan semua ${g.items.length}`}</button> : null}
        {g.bulk ? (<>
          <button type="button" className="ml-auto text-xs font-medium text-ink-muted hover:text-ink" onClick={() => setSel(sel.size === g.items.length ? new Set() : new Set(g.items.map((i) => i.id)))}>{sel.size === g.items.length ? "Batal pilih" : "Pilih semua"}</button>
          <Button size="sm" variant="primary" disabled={!sel.size} onClick={() => setDlg(true)}>{g.bulk}{sel.size ? ` (${sel.size})` : ""}</Button>
        </>) : null}
      </div>
      {g.kind === "unassigned_24h" ? <AutoAssignDialog ids={bookingIds} open={dlg} onOpenChange={(o) => { setDlg(o); if (!o) setSel(new Set()); }} /> : null}
      {g.kind === "overdue_final" || g.kind === "final_soon" ? <ReminderDialog ids={bookingIds} open={dlg} onOpenChange={(o) => { setDlg(o); if (!o) setSel(new Set()); }} /> : null}
      {g.kind === "ready_delivery" ? <StatusDialog ids={bookingIds} initial="delivered" open={dlg} onOpenChange={(o) => { setDlg(o); if (!o) setSel(new Set()); }} /> : null}
      {g.kind === "msg_failed" ? <BulkDialog open={dlg} onOpenChange={(o) => { setDlg(o); if (!o) setSel(new Set()); }} title="Kirim ulang pesan gagal" confirmLabel="Kirim ulang" deps={[ids.join()]}
        check={(): BulkCheck => ({ valid: g.items.filter((i) => sel.has(i.id) && !/tidak terdaftar|memblokir/i.test(i.sub)).map((i) => ({ id: i.id, label: i.label })), invalid: g.items.filter((i) => sel.has(i.id) && /tidak terdaftar|memblokir/i.test(i.sub)).map((i) => ({ id: i.id, label: i.label, reason: "Perbaiki nomor dulu di Pesan Gagal" })) })}
        apply={retryMessages} /> : null}
      {g.kind === "folder_failed" ? <BulkDialog open={dlg} onOpenChange={(o) => { setDlg(o); if (!o) setSel(new Set()); }} title="Buat ulang folder Drive" description="Memakai adapter Drive simulasi." confirmLabel="Buat ulang" deps={[ids.join()]}
        check={(): BulkCheck => ({ valid: ids.map((id) => ({ id, label: `${id} · ${getIndex().customer.get(getIndex().booking.get(id)!.customerId)!.name}` })), invalid: [] })}
        apply={async (v) => { const rs = await Promise.all(v.map(async (id) => [id, await retryFolder(id)] as const)); return { done: rs.filter(([, r]) => r.ok).map(([id]) => id), failed: rs.filter(([, r]) => !r.ok).map(([id, r]) => ({ id, reason: r.message })) }; }} /> : null}
    </div>
  );
}
