"use client";
/** Panel detail booking (7 tab), bisa dibuka dari halaman mana pun lewat openBooking(id). */
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import * as D from "@radix-ui/react-dialog";
import { AlertTriangle, CalendarClock, Ban, Copy, CreditCard, Flag, FolderOpen, Link2, MoreHorizontal, RefreshCw, Send, ShieldCheck, UserPlus, UserX, X, ArrowRightLeft, Upload, Bell } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { Button } from "@/components/ui/button";
import { Tabs, TabList, TabPanel } from "@/components/ui/tabs";
import { StatusBadge, StatusOf } from "@/components/ui/status-badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Callout } from "@/components/ui/callout";
import { Textarea, Input } from "@/components/ui/field";
import { Switch } from "@/components/ui/checkbox";
import { Person, Mono } from "@/components/ui/misc";
import { useDB, now } from "@/data/store";
import * as A from "@/data/actions";
import { bookingConflicts, outstanding, paidAmount, editorOf, WORK_FLOW } from "@/domain/rules";
import { TZ_LABEL } from "@/domain/types";
import { assignMeta, folderMeta, msgMeta, proofMeta, txMeta, workMeta, exceptionMeta, paymentMeta } from "@/lib/status";
import { dateTime, dayLabel, rupiah, sessionRange, relative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { StatusDialog, RescheduleDialog, AssignDialog, CancelDialog, PaymentDialog } from "./booking-dialogs";
import { Tag } from "./bits";

// --- state global sederhana ---
let current: { id: string | null; tab: string } = { id: null, tab: "ringkasan" };
const subs = new Set<() => void>();
export function openBooking(id: string, tab = "ringkasan") { current = { id, tab }; subs.forEach((s) => s()); }
export function closeBooking() { current = { ...current, id: null }; subs.forEach((s) => s()); }
export function useOpenBooking() { return React.useSyncExternalStore((l) => { subs.add(l); return () => subs.delete(l); }, () => current, () => current); }

export function BookingDrawerProvider({ children }: { children: React.ReactNode }) {
  const cur = useOpenBooking();
  return (
    <>
      {children}
      <D.Root open={!!cur.id} onOpenChange={(o) => !o && closeBooking()} modal={false}>
        <D.Portal>
          <D.Content aria-describedby={undefined} onInteractOutside={(e) => e.preventDefault()} onOpenAutoFocus={(e) => e.preventDefault()}
            className="fixed inset-y-0 right-0 z-[55] flex w-full max-w-[600px] flex-col border-l border-line bg-surface shadow-overlay outline-none data-[state=closed]:animate-drawer-out data-[state=open]:animate-drawer-in">
            <D.Title className="sr-only">Detail booking {cur.id}</D.Title>
            {cur.id ? <BookingDetail key={cur.id} id={cur.id} tab={cur.tab} /> : null}
          </D.Content>
        </D.Portal>
      </D.Root>
    </>
  );
}

type DialogKind = null | "status" | "reschedule" | "assign" | "editor" | "cancel" | "payment";

function BookingDetail({ id, tab: initialTab }: { id: string; tab: string }) {
  const { db, ix } = useDB();
  const [tab, setTab] = React.useState(initialTab);
  const [dlg, setDlg] = React.useState<DialogKind>(null);
  React.useEffect(() => setTab(initialTab), [initialTab]);
  const b = ix.booking.get(id);
  if (!b) return <div className="p-6 text-sm">Booking {id} tidak ditemukan. <Button onClick={closeBooking}>Tutup</Button></div>;
  const c = ix.customer.get(b.customerId)!;
  const pkg = ix.pkg.get(b.packageId)!;
  const loc = ix.loc.get(b.locationId)!;
  const reg = ix.region.get(loc.regionId)!;
  const ev = b.eventId ? ix.event.get(b.eventId) : undefined;
  const asg = ix.assignmentsByBooking.get(id) ?? [];
  const txs = (ix.txByBooking.get(id) ?? []).slice().sort((a, b2) => a.at.localeCompare(b2.at));
  const folder = ix.folder.get(id);
  const msgs = db.messages.filter((m) => m.bookingId === id);
  const logs = db.audit.filter((l) => l.entityId === id || l.ref === id || l.entityId.includes(id));
  const conflicts = bookingConflicts(db, ix, b);
  const rest = outstanding(ix, b);
  const pending = txs.find((t) => t.status === "processing");
  const editor = editorOf(ix, id);
  const t = now();
  const active = !b.exception;
  const trackingUrl = `https://${db.settings.business.domain}/t/${b.trackingToken}`;
  const copy = (s: string, msg: string) => { void navigator.clipboard?.writeText(s).then(() => toast.success(msg), () => toast.error("Tidak bisa menyalin di browser ini")); };

  return (
    <>
      <header className="flex flex-col gap-3 border-b border-line px-5 pb-3 pt-4">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Mono className="text-sm">{b.id}</Mono>
              {b.exception ? <StatusOf meta={exceptionMeta[b.exception]} /> : <StatusOf meta={workMeta[b.status]} />}
              <StatusOf meta={paymentMeta[b.payment]} />
              {b.priority ? <StatusBadge tone="danger">Prioritas</StatusBadge> : null}
            </div>
            <h2 className="mt-1.5 truncate text-md font-semibold">{c.name}</h2>
            <p className="truncate text-sm text-ink-muted">{pkg.name} · {loc.name}, {reg.city}</p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><IconButton label="Tindakan" icon={<MoreHorizontal />} variant="secondary" /></DropdownMenuTrigger>
            <DropdownMenuContent className="min-w-[240px]">
              <DropdownMenuItem icon={<ArrowRightLeft />} disabled={!active} onSelect={() => setDlg("status")}>Ubah status pekerjaan</DropdownMenuItem>
              <DropdownMenuItem icon={<CalendarClock />} disabled={!active || b.status !== "scheduled"} onSelect={() => setDlg("reschedule")}>Reschedule</DropdownMenuItem>
              <DropdownMenuItem icon={<UserPlus />} disabled={!active || b.status !== "scheduled"} onSelect={() => setDlg("assign")}>Tugaskan fotografer</DropdownMenuItem>
              <DropdownMenuItem icon={<ArrowRightLeft />} disabled={!active} onSelect={() => setDlg("editor")}>Alihkan editing</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem icon={<CreditCard />} disabled={!active || rest <= 0} onSelect={() => setDlg("payment")}>Catat pembayaran manual</DropdownMenuItem>
              <DropdownMenuItem icon={<Bell />} disabled={!active || rest <= 0} onSelect={() => { const r = A.sendPaymentReminder([id]); r.done.length ? toast.success("Pengingat pelunasan masuk antrean WhatsApp") : toast.error(r.failed[0]?.reason ?? "Gagal"); }}>Kirim pengingat pelunasan</DropdownMenuItem>
              <DropdownMenuItem icon={<Flag />} disabled={!active} onSelect={() => { A.setPriority([id], !b.priority); toast.success(b.priority ? "Prioritas dihapus" : "Ditandai prioritas"); }}>{b.priority ? "Hapus prioritas editing" : "Tandai prioritas editing"}</DropdownMenuItem>
              <DropdownMenuItem icon={<Link2 />} disabled={b.trackingRevoked} onSelect={() => copy(trackingUrl, "Link tracking disalin")}>Salin link tracking</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem icon={<UserX />} disabled={!active || Date.parse(b.start) > t || b.status !== "scheduled" && b.status !== "in_session"} onSelect={() => { const r = A.markNoShow(id); r.ok ? toast.success(r.message) : toast.error(r.message); }}>Tandai tidak hadir</DropdownMenuItem>
              <DropdownMenuItem icon={<Ban />} danger disabled={!active || b.status === "delivered"} onSelect={() => setDlg("cancel")}>Batalkan booking…</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <IconButton label="Tutup panel" shortcut="Esc" icon={<X />} onClick={closeBooking} />
        </div>
        <Progress status={b.status} exception={!!b.exception} />
      </header>

      <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col">
        <div className="overflow-x-auto px-5 scrollbar-none">
          <TabList variant="underline" items={[
            { value: "ringkasan", label: "Ringkasan" }, { value: "sesi", label: "Sesi" }, { value: "penugasan", label: "Penugasan", count: asg.filter((a) => a.status === "accepted" || a.status === "offered").length },
            { value: "pembayaran", label: "Pembayaran" }, { value: "folder", label: "Folder Foto" }, { value: "komunikasi", label: "Komunikasi", count: msgs.length }, { value: "aktivitas", label: "Aktivitas" },
          ]} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <TabPanel value="ringkasan" className="flex flex-col gap-5 outline-none">
            {conflicts.length ? <Callout tone="danger" title="Konflik jadwal" action={<Button size="sm" onClick={() => setDlg("assign")}>Ganti fotografer</Button>}>{conflicts.map((x) => x.detail).join(" · ")}</Callout> : null}
            {active && b.status === "scheduled" && !asg.some((a) => a.role === "photographer" && a.status === "accepted") ? <Callout tone="warning" title="Belum ada fotografer yang menerima" action={<Button size="sm" variant="primary" onClick={() => setDlg("assign")}>Tugaskan</Button>}>Sesi {relative(b.start, t)}.</Callout> : null}
            {pending ? <Callout tone="warning" title="Bukti pembayaran menunggu verifikasi" action={<Button size="sm" onClick={() => setTab("pembayaran")}>Periksa bukti</Button>}>{rupiah(pending.amount)} via {pending.method}</Callout> : null}
            {active && rest > 0 && Date.parse(b.finalDue) < t ? <Callout tone="danger" title="Pelunasan melewati tenggat" action={<Button size="sm" onClick={() => setDlg("payment")}>Catat pembayaran</Button>}>Sisa {rupiah(rest)}; jatuh tempo {dateTime(b.finalDue, reg.tz)}.</Callout> : null}
            <Props items={[
              ["Pelanggan", <span key="c" className="flex flex-col"><Link href={`/pelanggan?id=${c.id}`} className="font-medium hover:underline">{c.name}</Link><span className="text-xs text-ink-muted">{c.phone} · {c.email || "tanpa email"}</span></span>],
              ["Sesi", <span key="s" className="tabular">{dayLabel(b.start, reg.tz)} · {sessionRange(b.start, b.end, reg.tz)}</span>],
              ["Lokasi", `${loc.name}, ${reg.city}`],
              ["Event", ev ? <Link key="e" href={`/event?id=${ev.id}`} className="hover:underline">{ev.name}</Link> : "—"],
              ["Dipesan", <span key="d" className="tabular">{dateTime(b.bookedAt)} WIB</span>],
              ["Total", <span key="t" className="tabular">{rupiah(b.price.total)} · dibayar {rupiah(paidAmount(ix, id))}</span>],
              ["Editor", editor ? ix.fl.get(editor.freelancerId)!.name + (editor.role === "photographer" ? " (fotografer sesi)" : " (dialihkan)") : "—"],
              ["Label", <span key="l" className="flex flex-wrap gap-1">{b.tags.length ? b.tags.map((g) => <button key={g} type="button" onClick={() => A.removeTag(id, g)} title="Hapus label" className="group"><Tag>{g} <X className="ml-0.5 size-3 opacity-50 group-hover:opacity-100" /></Tag></button>) : <span className="text-ink-subtle">—</span>}</span>],
            ]} />
            <Notes id={id} notes={b.notes} />
          </TabPanel>

          <TabPanel value="sesi" className="flex flex-col gap-5 outline-none">
            <Props items={[
              ["Tanggal", dayLabel(b.start, reg.tz)], ["Jam", `${sessionRange(b.start, b.end, reg.tz)} (${b.durationMin} menit)`], ["Zona waktu", `${TZ_LABEL[reg.tz]} · ${reg.tz}`],
              ["Lokasi", loc.name], ["Titik temu", loc.meetingPoint], ["Akses", loc.access], ["Kapasitas", `${loc.capacityPerSlot} sesi paralel`],
            ]} />
            <div className="flex flex-wrap gap-2">
              <Button disabled={!active || b.status !== "scheduled"} onClick={() => setDlg("reschedule")}><CalendarClock />Reschedule</Button>
              <Button disabled={!active} onClick={() => setDlg("status")}><ArrowRightLeft />Ubah status</Button>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold">Riwayat jadwal</h3>
              {b.reschedules.length ? (
                <ol className="flex flex-col gap-2 text-sm">{b.reschedules.map((r, i) => (
                  <li key={i} className="rounded-md border border-line px-3 py-2"><div className="tabular">{dayLabel(r.from.start, reg.tz)} {sessionRange(r.from.start, r.from.end, reg.tz)} → <b className="font-medium">{dayLabel(r.to.start, reg.tz)} {sessionRange(r.to.start, r.to.end, reg.tz)}</b></div><div className="text-xs text-ink-muted">oleh {r.by} · {dateTime(r.at)} WIB · disetujui pelanggan</div></li>
                ))}</ol>
              ) : <p className="text-sm text-ink-muted">Belum pernah dijadwalkan ulang.</p>}
            </div>
          </TabPanel>

          <TabPanel value="penugasan" className="flex flex-col gap-4 outline-none">
            <p className="text-sm text-ink-muted">Paket butuh {pkg.photographers} fotografer. Fotografer yang menerima otomatis menjadi editor bawaan.</p>
            <ul className="flex flex-col gap-2">
              {asg.length === 0 ? <li className="rounded-md border border-dashed border-line-strong px-4 py-6 text-center text-sm text-ink-muted">Belum ada penugasan.</li> : asg.map((a) => {
                const f = ix.fl.get(a.freelancerId)!;
                return (
                  <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-md border border-line px-3 py-2.5">
                    <Person name={f.name} sub={`${a.role === "photographer" ? "Fotografer" : "Editor (alih)"} · ${ix.region.get(f.regionId)!.city} · fee ${rupiah(a.fee)}`} />
                    <span className="ml-auto flex items-center gap-2">
                      <StatusOf meta={assignMeta[a.status]} />
                      {a.status === "offered" ? (<>
                        <Button size="sm" onClick={() => { const r = A.respondAssignment(a.id, true, true); r.ok ? toast.success("Dicatat: freelancer menerima (simulasi portal)") : toast.error(r.message); }}>Simulasikan terima</Button>
                        <Button size="sm" variant="ghost" onClick={() => { A.respondAssignment(a.id, false, true); toast("Dicatat: freelancer menolak"); }}>Tolak</Button>
                      </>) : null}
                      {(a.status === "accepted" || a.status === "offered") ? <Button size="sm" variant="ghost" onClick={() => { const r = A.cancelAssignment(a.id, "Dibatalkan admin"); r.ok ? toast.success(r.message) : toast.error(r.message); }}>Batalkan</Button> : null}
                    </span>
                    {a.status === "offered" ? <span className="w-full text-xs text-ink-muted">Batas respons {dateTime(a.respondBy)} WIB ({relative(a.respondBy, t)})</span> : null}
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" disabled={!active || b.status !== "scheduled"} onClick={() => setDlg("assign")}><UserPlus />Tugaskan fotografer</Button>
              <Button disabled={!active} onClick={() => setDlg("editor")}><ArrowRightLeft />Alihkan editing</Button>
            </div>
          </TabPanel>

          <TabPanel value="pembayaran" className="flex flex-col gap-5 outline-none">
            <div className="rounded-md bg-sunken px-4 py-3 text-sm">
              <div className="mb-1 text-xs font-medium text-ink-muted">Snapshot harga saat booking (tidak berubah bila harga katalog diubah)</div>
              <Row k={`${pkg.name} @ ${loc.name}`} v={rupiah(b.price.base)} />
              {b.price.addOns.map((x) => <Row key={x.id} k={`+ ${x.name}`} v={rupiah(x.price)} />)}
              {b.price.discount ? <Row k={`Promo ${b.price.promoCode}`} v={rupiah(-b.price.discount)} /> : null}
              <Row k="Total" v={rupiah(b.price.total)} strong />
              <Row k={`DP ${b.price.dpPercent}%`} v={rupiah(b.price.dp)} />
              <Row k="Sudah dibayar" v={rupiah(paidAmount(ix, id))} />
              <Row k="Sisa" v={rupiah(rest)} strong />
              <Row k="Tenggat pelunasan" v={`${dateTime(b.finalDue, reg.tz)} ${TZ_LABEL[reg.tz]}`} />
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold">Transaksi</h3>
              <ul className="flex flex-col gap-2">
                {txs.map((x) => (
                  <li key={x.id} className="rounded-md border border-line px-3 py-2.5 text-sm">
                    <div className="flex flex-wrap items-center gap-2"><Mono>{x.id}</Mono><span>{x.kind === "FULL" ? "Lunas langsung" : x.kind === "DP" ? (x.amount < 0 ? "Refund" : "DP") : "Pelunasan"}</span><span className="text-ink-muted">· {x.method}</span><span className="tabular ml-auto font-medium">{rupiah(x.amount)}</span><StatusOf meta={txMeta[x.status]} /></div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">{dateTime(x.at)} WIB {x.gatewayRef ? <>· ref <Mono>{x.gatewayRef}</Mono></> : null} {x.proof.status !== "none" ? <>· bukti <StatusOf meta={proofMeta[x.proof.status]} /></> : null} {x.proof.note ? `· ${x.proof.note}` : ""}</div>
                    {x.status === "processing" ? <ProofActions txId={x.id} /> : null}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button disabled={!active || rest <= 0} onClick={() => setDlg("payment")}><CreditCard />Catat pembayaran</Button>
              <Button onClick={() => { const r = A.resendInvoice(id, "WhatsApp"); r.ok ? toast.success(r.message) : toast.error(r.message); }}><Send />Kirim ulang invoice</Button>
              <Button variant="ghost" asChild><Link href={`/keuangan/invoice?id=${id}`}>Lihat invoice</Link></Button>
            </div>
          </TabPanel>

          <TabPanel value="folder" className="flex flex-col gap-5 outline-none">
            {folder ? (<>
              <div className="flex flex-wrap items-center gap-2"><StatusOf meta={folderMeta[folder.status]} /><span className="text-xs text-ink-muted">Sinkron {relative(folder.lastSync, t)}</span>{folder.driveId ? <span className="text-xs text-ink-muted">· ID <Mono>{folder.driveId}</Mono></span> : null}</div>
              {folder.error ? <Callout tone={folder.status === "failed" ? "danger" : "warning"} title={folder.status === "failed" ? "Folder gagal dibuat" : "Perlu perhatian"}>{folder.error}</Callout> : null}
              <p className="break-all rounded-md bg-sunken px-3 py-2 font-mono text-2xs text-ink-muted">{folder.path}</p>
              <ul className="grid grid-cols-2 gap-2 text-sm">
                {([["01. Bukti Pembayaran", folder.counts.payment, "Admin saja"], ["02. File dari Pelanggan", folder.counts.customer, "Admin & pelanggan"], ["03. Foto Mentah", folder.counts.raw, "Admin & fotografer"], ["04. Hasil Editing", folder.counts.edited, folder.shared.customer ? "Dibagikan ke pelanggan" : "Belum dibagikan"]] as const).map(([n, v, s]) => (
                  <li key={n} className="rounded-md border border-line px-3 py-2"><div className="flex items-center gap-2"><FolderOpen className="size-3.5 text-ink-subtle" /><span className="truncate">{n}</span><span className="tabular ml-auto font-medium">{v}</span></div><div className="text-xs text-ink-muted">{s}</div></li>
                ))}
              </ul>
              <div className="flex flex-col gap-2 text-sm">
                <label className="flex items-center justify-between gap-3"><span>Pelanggan bisa membuka hasil editing</span><Switch checked={folder.shared.customer} disabled={folder.status === "failed"} onCheckedChange={(v) => { const r = A.setFolderShare(id, v); toast.success(r.message); }} /></label>
                <div className="text-xs text-ink-muted">Freelancer dengan akses: {folder.shared.freelancerIds.map((f) => ix.fl.get(f)!.name).join(", ") || "—"}. Freelancer tidak pernah mendapat akses ke bukti pembayaran.</div>
              </div>
              <div className="flex flex-wrap gap-2">
                {folder.status === "failed" ? <AsyncButton icon={<RefreshCw />} label="Buat ulang folder" run={() => A.retryFolder(id)} /> : null}
                {folder.status === "permission" ? <AsyncButton icon={<ShieldCheck />} label="Perbaiki hak akses" run={() => A.fixFolderPermission(id)} /> : null}
                <AsyncButton icon={<RefreshCw />} label="Sinkronkan" run={() => A.syncFolder(id)} disabled={folder.status === "failed"} />
                <UploadButton id={id} />
              </div>
            </>) : <p className="text-sm text-ink-muted">Folder dibuat setelah booking terkonfirmasi.</p>}
            <div className="border-t border-line pt-4">
              <h3 className="mb-1 text-sm font-semibold">Link tracking pelanggan</h3>
              <p className="mb-2 text-xs text-ink-muted">Token acak & privat — bukan Booking ID. Bisa dicabut atau dibuat ulang bila tersebar.</p>
              {b.trackingRevoked ? <StatusBadge tone="danger">Dicabut</StatusBadge> : <p className="break-all font-mono text-2xs text-ink-muted">{db.settings.business.domain}/t/{b.trackingToken.slice(0, 6)}••••••••••••</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" disabled={b.trackingRevoked} onClick={() => copy(trackingUrl, "Link tracking disalin")}><Copy />Salin</Button>
                <Button size="sm" onClick={() => toast.success(A.regenerateTracking(id).message)}><RefreshCw />Buat ulang</Button>
                <Button size="sm" variant="ghost" disabled={b.trackingRevoked} onClick={() => toast.success(A.revokeTracking(id).message)}>Cabut</Button>
              </div>
            </div>
          </TabPanel>

          <TabPanel value="komunikasi" className="flex flex-col gap-3 outline-none">
            {msgs.length === 0 ? <p className="text-sm text-ink-muted">Belum ada pesan WhatsApp untuk booking ini.</p> : msgs.map((m) => (
              <div key={m.id} className="rounded-md border border-line px-3 py-2.5 text-sm">
                <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{m.event}</span><span className="text-xs text-ink-muted">→ {m.name} ({m.recipient === "customer" ? "pelanggan" : "freelancer"})</span><span className="ml-auto"><StatusOf meta={msgMeta[m.status]} /></span></div>
                <p className="mt-1 line-clamp-3 whitespace-pre-line text-ink-muted">{m.body}</p>
                <div className="mt-1 flex items-center gap-2 text-xs text-ink-subtle">{dateTime(m.at)} WIB · percobaan {m.attempts}{m.error ? <span className="text-danger-fg">· {m.error}</span> : null}
                  {m.status === "failed" ? <Button size="sm" className="ml-auto" onClick={() => { const r = A.retryMessages([m.id]); r.done.length ? toast.success("Dikirim ulang") : toast.error(r.failed[0]!.reason); }}>Kirim ulang</Button> : null}
                </div>
              </div>
            ))}
            <Link href={`/inbox?customer=${b.customerId}`} className="text-sm font-medium text-accent hover:underline">Buka percakapan di Customer Inbox</Link>
          </TabPanel>

          <TabPanel value="aktivitas" className="outline-none">
            <ol className="flex flex-col">
              {logs.map((l) => (
                <li key={l.id} className="border-l border-line pb-4 pl-4 text-sm relative before:absolute before:-left-[4px] before:top-1.5 before:size-[7px] before:rounded-full before:bg-line-strong">
                  <div className="font-medium">{l.action}</div>
                  {l.before || l.after ? <div className="text-xs text-ink-muted">{l.before ? `${l.before} → ` : ""}{l.after}</div> : null}
                  <div className="text-xs text-ink-subtle">{l.actor} · {dateTime(l.at)} WIB</div>
                </li>
              ))}
              <li className="relative border-l border-line pl-4 text-sm before:absolute before:-left-[4px] before:top-1.5 before:size-[7px] before:rounded-full before:bg-accent"><div className="font-medium">Booking dibuat & DP diterima</div><div className="text-xs text-ink-subtle">Website · {dateTime(b.bookedAt)} WIB</div></li>
            </ol>
          </TabPanel>
        </div>
      </Tabs>

      <StatusDialog ids={[id]} open={dlg === "status"} onOpenChange={(o) => !o && setDlg(null)} initial={WORK_FLOW[Math.min(6, WORK_FLOW.indexOf(b.status) + 1)]} />
      {dlg === "reschedule" ? <RescheduleDialog id={id} open onOpenChange={(o) => !o && setDlg(null)} /> : null}
      {dlg === "assign" || dlg === "editor" ? <AssignDialog id={id} role={dlg === "assign" ? "photographer" : "editor"} open onOpenChange={(o) => !o && setDlg(null)} /> : null}
      {dlg === "cancel" ? <CancelDialog id={id} open onOpenChange={(o) => !o && setDlg(null)} /> : null}
      {dlg === "payment" ? <PaymentDialog id={id} open onOpenChange={(o) => !o && setDlg(null)} /> : null}
    </>
  );
}

function Progress({ status, exception }: { status: string; exception: boolean }) {
  const i = WORK_FLOW.indexOf(status as never);
  return (
    <ol className="flex gap-1" aria-label="Tahap pekerjaan">
      {WORK_FLOW.map((s, k) => <li key={s} title={workMeta[s].label} aria-current={k === i ? "step" : undefined} className={cn("h-1 flex-1 rounded-full", exception ? "bg-line" : k <= i ? "bg-accent" : "bg-line")}><span className="sr-only">{workMeta[s].label}</span></li>)}
    </ol>
  );
}

function Props({ items }: { items: [React.ReactNode, React.ReactNode][] }) {
  return <dl className="grid grid-cols-[104px_1fr] gap-x-4 gap-y-2.5 text-sm">{items.map(([k, v], i) => <React.Fragment key={i}><dt className="text-ink-muted">{k}</dt><dd className="min-w-0">{v}</dd></React.Fragment>)}</dl>;
}
function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return <div className={cn("flex justify-between gap-3 py-0.5", strong && "font-semibold")}><span className="truncate">{k}</span><span className="tabular">{v}</span></div>;
}

function Notes({ id, notes }: { id: string; notes: { id: string; at: string; by: string; text: string }[] }) {
  const [text, setText] = React.useState("");
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">Catatan internal</h3>
      <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Hanya terlihat oleh admin" aria-label="Catatan internal" />
      <div><Button size="sm" disabled={!text.trim()} onClick={() => { const r = A.addNote(id, text); if (r.ok) { setText(""); toast.success(r.message); } }}>Simpan catatan</Button></div>
      {notes.map((n) => <div key={n.id} className="rounded-md bg-sunken px-3 py-2 text-sm"><p className="whitespace-pre-line">{n.text}</p><p className="mt-0.5 text-xs text-ink-subtle">{n.by} · {dateTime(n.at)} WIB</p></div>)}
    </div>
  );
}

function ProofActions({ txId }: { txId: string }) {
  const [note, setNote] = React.useState("");
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line pt-2">
      <span className="text-xs text-ink-muted">Bukti transfer (simulasi file) — cocokkan nominal & nama pengirim di mutasi rekening.</span>
      <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Alasan bila ditolak" className="h-control-sm flex-1" aria-label="Catatan verifikasi" />
      <Button size="sm" variant="primary" onClick={() => { const r = A.verifyProof(txId, true, note); r.ok ? toast.success(r.message) : toast.error(r.message); }}>Terima</Button>
      <Button size="sm" onClick={() => { const r = A.verifyProof(txId, false, note); r.ok ? toast.success(r.message) : toast.error(r.message); }}>Tolak</Button>
    </div>
  );
}

export function AsyncButton({ label, icon, run, disabled, size = "md", variant = "secondary" }: { label: string; icon?: React.ReactNode; run: () => Promise<A.Result>; disabled?: boolean; size?: "sm" | "md"; variant?: "primary" | "secondary" | "ghost" }) {
  const [busy, setBusy] = React.useState(false);
  return (
    <Button size={size} variant={variant} disabled={disabled || busy} onClick={async () => { setBusy(true); const r = await run(); setBusy(false); r.ok ? toast.success(r.message) : toast.error(r.message); }}>
      {busy ? <RefreshCw className="animate-spin" /> : icon}{label}
    </Button>
  );
}

function UploadButton({ id }: { id: string }) {
  const [n, setN] = React.useState("");
  const [open, setOpen] = React.useState(false);
  if (!open) return <Button onClick={() => setOpen(true)}><Upload />Catat upload</Button>;
  return (
    <span className="flex items-center gap-1.5">
      <Input value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, ""))} placeholder="Jumlah file" className="h-control-md w-28" aria-label="Jumlah file" />
      <Button size="sm" onClick={() => { const r = A.recordUpload(id, "raw", Number(n)); r.ok ? toast.success(r.message) : toast.error(r.message); setOpen(false); setN(""); }} disabled={!Number(n)}>Mentah</Button>
      <Button size="sm" onClick={() => { const r = A.recordUpload(id, "edited", Number(n)); r.ok ? toast.success(r.message) : toast.error(r.message); setOpen(false); setN(""); }} disabled={!Number(n)}>Hasil edit</Button>
    </span>
  );
}

export { AlertTriangle };
