/** Daftar hal yang perlu tindakan, dihitung dari data. Dipakai Overview & Action Center. */
import type { DB } from "@/domain/types";
import { acceptedPhotographer, bookingConflicts, outstanding, type Index } from "@/domain/rules";

export type Severity = "Kritis" | "Tinggi" | "Normal";
export type ActionKind = "declined_near" | "no_access" | "raw_missing" | "inbox" | "final_soon" | "honor_ready" | "unassigned_24h" | "overlap" | "late_payment" | "folder_failed" | "proof" | "overdue_final" | "msg_failed" | "editing_late" | "offer_expiring" | "ready_delivery" | "folder_stale" | "payout_failed" | "dup_customer" | "bank_unverified";
export type ActionGroup = { kind: ActionKind; severity: Severity; title: string; hint: string; items: { id: string; label: string; sub: string; bookingId?: string }[]; href: string; bulk?: string };

const H = 3_600_000;
export function buildActions(db: DB, ix: Index, now: number, filter?: (bookingId: string) => boolean): ActionGroup[] {
  const ok = (bid?: string) => !bid || !filter || filter(bid);
  const name = (bid: string) => ix.customer.get(ix.booking.get(bid)!.customerId)!.name;
  const live = db.bookings.filter((b) => !b.exception && ok(b.id));
  const upcoming = live.filter((b) => b.status === "scheduled" && Date.parse(b.start) > now);
  const g: ActionGroup[] = [
    { kind: "unassigned_24h", severity: "Kritis", title: "Sesi < 48 jam tanpa fotografer", hint: "Tugaskan sekarang atau hubungi pelanggan", href: "/penugasan?view=unassigned", bulk: "Tugaskan otomatis",
      items: upcoming.filter((b) => Date.parse(b.start) - now < 48 * H && !acceptedPhotographer(ix, b.id)).map((b) => ({ id: b.id, bookingId: b.id, label: `${b.id} · ${name(b.id)}`, sub: ix.loc.get(b.locationId)!.name })) },
    { kind: "overlap", severity: "Kritis", title: "Fotografer bentrok jadwal", hint: "Satu fotografer di dua sesi yang bertumpuk", href: "/sesi?view=conflict",
      items: upcoming.filter((b) => bookingConflicts(db, ix, b).some((c) => c.kind === "overlap")).map((b) => ({ id: b.id, bookingId: b.id, label: `${b.id} · ${name(b.id)}`, sub: bookingConflicts(db, ix, b).find((c) => c.kind === "overlap")!.detail })) },
    { kind: "late_payment", severity: "Kritis", title: "Pembayaran berhasil, booking belum terkonfirmasi", hint: "Rekonsiliasi: buat booking bila slot tersedia, atau refund", href: "/booking?tab=reservasi",
      items: db.reservations.filter((r) => r.status === "late_payment").map((r) => ({ id: r.id, label: `${r.id} · ${r.customerName}`, sub: ix.loc.get(r.locationId)!.name })) },
    { kind: "declined_near", severity: "Kritis", title: "Fotografer menolak / membatalkan < 72 jam sebelum sesi", hint: "Cari pengganti segera", href: "/penugasan?view=declined",
      items: db.assignments.filter((a) => (a.status === "declined" || a.status === "cancelled") && a.role === "photographer" && ok(a.bookingId)).filter((a) => { const b = ix.booking.get(a.bookingId)!; return !b.exception && b.status === "scheduled" && Date.parse(b.start) > now && Date.parse(b.start) - now < 72 * H && !acceptedPhotographer(ix, b.id); }).map((a) => ({ id: a.id, bookingId: a.bookingId, label: `${a.bookingId} · ${name(a.bookingId)}`, sub: `${ix.fl.get(a.freelancerId)!.name} · ${ix.loc.get(ix.booking.get(a.bookingId)!.locationId)!.name}` })) },
    { kind: "no_access", severity: "Kritis", title: "Pelanggan tidak bisa mengakses hasil foto", hint: "Foto sudah dikirim tetapi akses folder/tracking bermasalah", href: "/folder?status=permission",
      items: live.filter((b) => b.status === "delivered" && (b.trackingRevoked || ["permission", "failed"].includes(ix.folder.get(b.id)?.status ?? "") || !ix.folder.get(b.id)?.shared.customer)).map((b) => ({ id: b.id, bookingId: b.id, label: `${b.id} · ${name(b.id)}`, sub: b.trackingRevoked ? "Link tracking dicabut" : "Hak akses folder belum valid" })) },
    { kind: "folder_failed", severity: "Kritis", title: "Folder Drive gagal dibuat", hint: "Foto tidak bisa diunggah sampai folder ada", href: "/folder?status=failed", bulk: "Buat ulang folder",
      items: db.folders.filter((f) => f.status === "failed" && ok(f.bookingId) && !ix.booking.get(f.bookingId)!.exception).map((f) => ({ id: f.bookingId, bookingId: f.bookingId, label: `${f.bookingId} · ${name(f.bookingId)}`, sub: f.error ?? "" })) },
    { kind: "proof", severity: "Tinggi", title: "Bukti pembayaran menunggu verifikasi", hint: "Cocokkan dengan mutasi rekening", href: "/keuangan/verifikasi",
      items: db.transactions.filter((t) => t.status === "processing" && ok(t.bookingId)).map((t) => ({ id: t.id, bookingId: t.bookingId, label: `${t.bookingId} · ${name(t.bookingId)}`, sub: `${t.method} · Rp${t.amount.toLocaleString("id-ID")}` })) },
    { kind: "overdue_final", severity: "Tinggi", title: "Pelunasan lewat tenggat (H-1)", hint: "Kirim pengingat atau catat pembayaran", href: "/booking?view=overdue", bulk: "Kirim pengingat",
      items: live.filter((b) => outstanding(ix, b) > 0 && Date.parse(b.finalDue) < now && !(ix.txByBooking.get(b.id) ?? []).some((t) => t.status === "processing")).map((b) => ({ id: b.id, bookingId: b.id, label: `${b.id} · ${name(b.id)}`, sub: `Sisa Rp${outstanding(ix, b).toLocaleString("id-ID")}` })) },
    { kind: "msg_failed", severity: "Tinggi", title: "WhatsApp gagal terkirim", hint: "Periksa nomor lalu kirim ulang", href: "/komunikasi/gagal", bulk: "Kirim ulang",
      items: db.messages.filter((m) => m.status === "failed" && ok(m.bookingId)).map((m) => ({ id: m.id, bookingId: m.bookingId, label: `${m.event} → ${m.name}`, sub: m.error ?? "" })) },
    { kind: "editing_late", severity: "Tinggi", title: "Editing melewati deadline", hint: "Hubungi editor atau alihkan editing", href: "/editing?view=late",
      items: live.filter((b) => (b.status === "editing" || b.status === "editing_queue") && b.editingDue && Date.parse(b.editingDue) < now).map((b) => ({ id: b.id, bookingId: b.id, label: `${b.id} · ${name(b.id)}`, sub: ix.pkg.get(b.packageId)!.name })) },
    { kind: "offer_expiring", severity: "Tinggi", title: "Penawaran belum direspons freelancer", hint: "Batas respons < 12 jam", href: "/penugasan?view=offered",
      items: db.assignments.filter((a) => a.status === "offered" && ok(a.bookingId) && Date.parse(a.respondBy) - now < 12 * H).map((a) => ({ id: a.id, bookingId: a.bookingId, label: `${a.bookingId} · ${ix.fl.get(a.freelancerId)!.name}`, sub: "Menunggu diterima" })) },
    { kind: "raw_missing", severity: "Tinggi", title: "Foto mentah belum diunggah (> 12 jam setelah sesi)", hint: "Ingatkan fotografer untuk upload ke 03. Foto Mentah", href: "/booking?view=await_upload",
      items: live.filter((b) => (b.status === "session_done" || b.status === "in_session") && b.rawFiles === 0 && now - Date.parse(b.end) > 12 * H).map((b) => ({ id: b.id, bookingId: b.id, label: `${b.id} · ${name(b.id)}`, sub: ix.loc.get(b.locationId)!.name })) },
    { kind: "inbox", severity: "Tinggi", title: "Pesan pelanggan belum ditangani", hint: "Balas dari Customer Inbox", href: "/inbox",
      items: db.conversations.filter((c) => c.status !== "handled").map((c) => ({ id: c.id, label: ix.customer.get(c.customerId)?.name ?? "-", sub: c.messages.at(-1)!.text })) },
    { kind: "final_soon", severity: "Normal", title: "Pelunasan mendekati tenggat (≤ 2 hari)", hint: "Kirim pengingat pelunasan", href: "/booking?view=await_final", bulk: "Kirim pengingat",
      items: live.filter((b) => outstanding(ix, b) > 0 && Date.parse(b.finalDue) >= now && Date.parse(b.finalDue) - now < 48 * H).map((b) => ({ id: b.id, bookingId: b.id, label: `${b.id} · ${name(b.id)}`, sub: `Sisa Rp${outstanding(ix, b).toLocaleString("id-ID")}` })) },
    { kind: "honor_ready", severity: "Normal", title: "Honor freelancer siap dibayarkan", hint: "Buat batch payout", href: "/keuangan/honor",
      items: Array.from(db.earnings.filter((e) => e.status === "eligible").reduce((m, e) => m.set(e.freelancerId, (m.get(e.freelancerId) ?? 0) + e.amount + e.adjustment), new Map<string, number>()).entries()).map(([fid, v]) => ({ id: fid, label: ix.fl.get(fid)!.name, sub: `Rp${v.toLocaleString("id-ID")}` })) },
    { kind: "ready_delivery", severity: "Normal", title: "Editing selesai, siap dikirim", hint: "Kirim foto ke pelanggan (perlu lunas)", href: "/pengiriman", bulk: "Kirim foto",
      items: live.filter((b) => b.status === "editing_done").map((b) => ({ id: b.id, bookingId: b.id, label: `${b.id} · ${name(b.id)}`, sub: b.payment === "paid" ? "Lunas" : "Belum lunas — tertahan" })) },
    { kind: "folder_stale", severity: "Normal", title: "Folder belum sinkron / masalah akses", hint: "Sinkronkan jumlah file & hak akses", href: "/folder?status=sync_stale,permission",
      items: db.folders.filter((f) => (f.status === "sync_stale" || f.status === "permission") && ok(f.bookingId)).map((f) => ({ id: f.bookingId, bookingId: f.bookingId, label: `${f.bookingId} · ${name(f.bookingId)}`, sub: f.status === "permission" ? "Masalah akses" : "Belum sinkron" })) },
    { kind: "payout_failed", severity: "Normal", title: "Payout honor gagal", hint: "Perbaiki rekening lalu proses ulang", href: "/keuangan/payout",
      items: db.batches.flatMap((bt) => bt.items.filter((i) => i.status === "failed").map((i) => ({ id: `${bt.id}:${i.freelancerId}`, label: `${bt.id} · ${ix.fl.get(i.freelancerId)!.name}`, sub: i.reason ?? "" }))) },
    { kind: "dup_customer", severity: "Normal", title: "Kemungkinan pelanggan duplikat", hint: "Gabungkan atau tandai berbeda", href: "/pelanggan?view=dup",
      items: db.customers.filter((c) => c.possibleDuplicateOf).map((c) => ({ id: c.id, label: c.name, sub: `Mirip ${ix.customer.get(c.possibleDuplicateOf!)?.name ?? "-"} · ${c.phone}` })) },
    { kind: "bank_unverified", severity: "Normal", title: "Rekening freelancer belum terverifikasi", hint: "Honor siap dibayar tertahan", href: "/freelancer?view=bank",
      items: db.freelancers.filter((f) => !f.bank.verified && db.earnings.some((e) => e.freelancerId === f.id && e.status === "eligible")).map((f) => ({ id: f.id, label: f.name, sub: `${f.bank.name} •••• ${f.bank.last4}` })) },
  ];
  return g;
}
