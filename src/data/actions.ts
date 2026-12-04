"use client";
/**
 * Semua perubahan data lewat sini. Setiap aksi:
 *  1) memvalidasi aturan bisnis (domain/rules.ts) pada data TERKINI,
 *  2) mengubah store, 3) mencatat audit log, 4) memicu otomatisasi WhatsApp bila relevan.
 * Integrasi luar memakai adapter simulasi (integrations/simulated.ts).
 */
import type { Reservation, TxMethod, Assignment, AutomationRule, Booking, DB, Earning, Expense, MessageLog, WorkStatus, Settings, Location, Promo, AddOn, PortfolioCollection, Customer, TenantUser, IntegrationKey, Freelancer, PhotoEvent } from "@/domain/types";
import { slotsFor, quote } from "@/domain/booking-engine";
import { acceptedPhotographer, canTransition, earningEligible, editorOf, HOUR, outstanding, recommend, validateReschedule, WORK_LABEL, MIN, DAY } from "@/domain/rules";
import { commit, getDB, getIndex, now } from "./store";
import { drive, gateway, whatsapp, calendar } from "@/integrations/simulated";

export const ACTOR = "Indra Al Fauzan";
/** Pelaku yang dicatat di audit log. Portal freelancer menjalankan aksi atas nama freelancer. */
let actor = ACTOR;
export function asActor<T>(name: string, fn: () => T): T { const prev = actor; actor = name; try { return fn(); } finally { actor = prev; } }
let seq = 1;
const uid = (p: string) => `${p}-${Date.now().toString(36)}${(seq++).toString(36)}`;
const iso = (ms: number) => new Date(ms).toISOString();

export type Result = { ok: true; message: string } | { ok: false; message: string };
export type BulkCheck = { valid: { id: string; label: string }[]; invalid: { id: string; label: string; reason: string }[] };
export type BulkResult = { done: string[]; failed: { id: string; reason: string }[] };

function audit(entity: string, entityId: string, action: string, before?: string, after?: string, result: "ok" | "partial" | "failed" = "ok", ref?: string) {
  getDB().audit.unshift({ id: uid("AU"), at: iso(now()), actor, entity, entityId, action, before, after, result, ref });
}

// ---------------- WhatsApp otomatis (berbasis event, idempoten) ----------------
const fill = (body: string, b: Booking | undefined, extra: Record<string, string> = {}) => {
  const db = getDB(), ix = getIndex();
  const c = b ? ix.customer.get(b.customerId) : undefined;
  const loc = b ? ix.loc.get(b.locationId) : undefined;
  const reg = loc ? ix.region.get(loc.regionId) : undefined;
  const ph = b ? acceptedPhotographer(ix, b.id) : undefined;
  const map: Record<string, string> = {
    nama: c?.name ?? "", booking_id: b?.id ?? "", paket: b ? ix.pkg.get(b.packageId)!.name : "", lokasi: loc?.name ?? "", titik_temu: loc?.meetingPoint ?? "",
    jadwal: b && reg ? new Intl.DateTimeFormat("id-ID", { timeZone: reg.tz, dateStyle: "medium", timeStyle: "short" }).format(Date.parse(b.start)) + (reg.tz === "Asia/Jakarta" ? " WIB" : reg.tz === "Asia/Makassar" ? " WITA" : " WIT") : "",
    link_tracking: b ? `https://${db.settings.business.domain}/t/${b.trackingToken.slice(0, 8)}…` : "", fotografer: ph ? ix.fl.get(ph.freelancerId)!.name : "-",
    bisnis: db.settings.business.name, sisa: b ? "Rp" + outstanding(ix, b).toLocaleString("id-ID") : "", ...extra,
  };
  return body.replace(/\{(\w+)\}/g, (_, k: string) => map[k] ?? `{${k}}`);
};

/** Kirim notifikasi untuk satu event. Kunci idempotensi mencegah pesan ganda. Mengembalikan id pesan atau alasan dilewati. */
export function triggerAutomation(event: string, b: Booking, recipient: { type: "customer" } | { type: "freelancer"; id: string }, extra?: Record<string, string>, force = false): string | null {
  const db = getDB(), ix = getIndex();
  const rule = db.automations.find((r) => r.event === event);
  if (!rule || (!rule.enabled && !force)) return null;
  const key = `${b.id}:${event}:${recipient.type}:${recipient.type === "freelancer" ? recipient.id : ""}:${b.version}`;
  if (db.messages.some((m) => m.idempotencyKey === key && m.status !== "failed")) return null;
  const person = recipient.type === "customer" ? ix.customer.get(b.customerId)! : ix.fl.get(recipient.id)!;
  const msg: MessageLog = {
    id: uid("WA"), bookingId: b.id, recipient: recipient.type, recipientId: person.id, name: person.name, phone: person.phone, event: rule.label,
    at: iso(now()), status: "queued", attempts: 1, idempotencyKey: key, body: fill(rule.body, b, { freelancer: person.name, ...extra }),
  };
  db.messages.unshift(msg);
  void deliver(msg.id);
  return msg.id;
}

async function deliver(messageId: string) {
  const m0 = getDB().messages.find((m) => m.id === messageId);
  if (!m0) return;
  const res = await whatsapp.send(m0);
  const m = getDB().messages.find((x) => x.id === messageId);
  if (!m) return;
  if (res.ok) { m.status = "sent"; m.providerRef = res.ref; m.error = undefined; commit(); setTimeout(() => { if (m.status === "sent") { m.status = "delivered"; commit(); } }, 1500); }
  else { m.status = "failed"; m.error = res.error; commit(); }
}

export function retryMessages(ids: string[]): BulkResult {
  const db = getDB();
  const done: string[] = [], failed: BulkResult["failed"] = [];
  for (const id of ids) {
    const m = db.messages.find((x) => x.id === id);
    if (!m) { failed.push({ id, reason: "Pesan tidak ditemukan" }); continue; }
    if (m.status !== "failed") { failed.push({ id, reason: "Sudah terkirim — tidak dikirim ulang (idempoten)" }); continue; }
    if (db.messages.some((x) => x.idempotencyKey === m.idempotencyKey && x.id !== m.id && x.status !== "failed")) { failed.push({ id, reason: "Pesan yang sama sudah terkirim lewat percobaan lain" }); continue; }
    m.status = "queued"; m.attempts++; m.at = iso(now());
    void deliver(m.id);
    done.push(id);
  }
  if (done.length) audit("WhatsApp", done.join(", "), `Kirim ulang ${done.length} pesan`);
  commit();
  return { done, failed };
}

export function updatePhone(kind: "customer" | "freelancer", id: string, phone: string): Result {
  const db = getDB();
  const p = kind === "customer" ? db.customers.find((c) => c.id === id) : db.freelancers.find((f) => f.id === id);
  if (!p) return { ok: false, message: "Data tidak ditemukan" };
  if (!/^08\d{8,12}$/.test(phone.replace(/[\s-]/g, ""))) return { ok: false, message: "Format nomor harus 08xxxxxxxxxx" };
  const before = p.phone;
  p.phone = phone.replace(/[\s-]/g, "");
  db.messages.filter((m) => m.recipientId === id && m.status === "failed").forEach((m) => { m.phone = p.phone; m.error = m.error === "Nomor tidak terdaftar di WhatsApp" ? "Nomor diperbarui — siap dikirim ulang" : m.error; });
  audit(kind === "customer" ? "Pelanggan" : "Freelancer", id, "Ubah nomor WhatsApp", before, p.phone);
  commit();
  return { ok: true, message: "Nomor diperbarui. Pesan gagal bisa dikirim ulang." };
}

// ---------------- Status pekerjaan ----------------
const STATUS_EVENT: Partial<Record<WorkStatus, string>> = { in_session: "session_started", session_done: "session_done", editing: "editing_started", editing_done: "editing_done", delivered: "delivered" };

export function checkTransition(ids: string[], to: WorkStatus): BulkCheck {
  const db = getDB(), ix = getIndex(), t = now();
  const out: BulkCheck = { valid: [], invalid: [] };
  for (const id of ids) {
    const b = ix.booking.get(id);
    if (!b) { out.invalid.push({ id, label: id, reason: "Tidak ditemukan" }); continue; }
    const label = `${b.id} · ${ix.customer.get(b.customerId)!.name}`;
    const c = canTransition(db, ix, b, to, t);
    if (c.ok) out.valid.push({ id, label }); else out.invalid.push({ id, label, reason: c.reason });
  }
  return out;
}

/** Re-validasi tepat sebelum menyimpan; booking yang berubah sejak dicek akan gagal dengan alasan. */
export function applyTransition(ids: string[], to: WorkStatus, notify = true): BulkResult {
  const db = getDB(), ix = getIndex(), t = now();
  const done: string[] = [], failed: BulkResult["failed"] = [];
  for (const id of ids) {
    const b = ix.booking.get(id);
    if (!b) { failed.push({ id, reason: "Tidak ditemukan" }); continue; }
    const c = canTransition(db, ix, b, to, t);
    if (!c.ok) { failed.push({ id, reason: c.reason }); continue; }
    const before = b.status;
    b.status = to; b.version++;
    if (to === "editing_done" && b.editedFiles === 0) b.editedFiles = ix.pkg.get(b.packageId)!.edited;
    if (to === "delivered") {
      b.deliveredAt = iso(t);
      const f = ix.folder.get(b.id); if (f) f.shared.customer = true;
      db.earnings.filter((e) => e.bookingId === b.id && e.status === "pending").forEach((e) => { if (earningEligible(db, ix, b.id).ok) e.status = "eligible"; });
    }
    audit("Booking", b.id, "Ubah status pekerjaan", WORK_LABEL[before], WORK_LABEL[to]);
    if (notify && STATUS_EVENT[to]) triggerAutomation(STATUS_EVENT[to]!, b, { type: "customer" });
    if (to === "delivered") { const ed = editorOf(ix, b.id); if (ed) triggerAutomation("earning_ready", b, { type: "freelancer", id: ed.freelancerId }, { honor: "Rp" + ed.fee.toLocaleString("id-ID") }); }
    done.push(id);
  }
  if (ids.length > 1) audit("Booking", `${ids.length} booking`, `Bulk ubah status → ${WORK_LABEL[to]}`, undefined, `${done.length} berhasil, ${failed.length} gagal`, failed.length ? (done.length ? "partial" : "failed") : "ok");
  commit();
  return { done, failed };
}

export function setPriority(ids: string[], value: boolean): BulkResult {
  const ix = getIndex();
  const done: string[] = [];
  const failed: BulkResult["failed"] = [];
  ids.forEach((id) => { const b = ix.booking.get(id); if (!b) return; if (b.exception) { failed.push({ id, reason: "Booking tidak aktif" }); return; } b.priority = value; b.version++; done.push(id); });
  audit("Booking", ids.length > 1 ? `${ids.length} booking` : ids[0]!, value ? "Tandai prioritas editing" : "Hapus prioritas");
  commit();
  return { done, failed };
}

export function addTag(ids: string[], tag: string): BulkResult {
  const ix = getIndex();
  const done: string[] = [];
  ids.forEach((id) => { const b = ix.booking.get(id); if (b && !b.tags.includes(tag)) { b.tags.push(tag); done.push(id); } });
  audit("Booking", ids.length > 1 ? `${ids.length} booking` : ids[0]!, `Tambah label "${tag}"`);
  commit();
  return { done, failed: ids.filter((i) => !done.includes(i)).map((id) => ({ id, reason: "Label sudah ada" })) };
}

export function removeTag(id: string, tag: string) {
  const b = getIndex().booking.get(id); if (!b) return;
  b.tags = b.tags.filter((t) => t !== tag); audit("Booking", id, `Hapus label "${tag}"`); commit();
}

export function addNote(id: string, text: string): Result {
  const b = getIndex().booking.get(id);
  if (!b) return { ok: false, message: "Booking tidak ditemukan" };
  if (!text.trim()) return { ok: false, message: "Catatan kosong" };
  b.notes.unshift({ id: uid("nt"), at: iso(now()), by: ACTOR, text: text.trim() });
  audit("Booking", id, "Tambah catatan internal");
  commit();
  return { ok: true, message: "Catatan disimpan" };
}

export function cancelBooking(id: string, reason: string, refund: boolean): Result {
  const db = getDB(), ix = getIndex();
  const b = ix.booking.get(id);
  if (!b) return { ok: false, message: "Booking tidak ditemukan" };
  if (b.exception) return { ok: false, message: "Booking sudah tidak aktif" };
  if (b.status === "delivered") return { ok: false, message: "Foto sudah dikirim; booking tidak bisa dibatalkan" };
  if (!reason.trim()) return { ok: false, message: "Alasan pembatalan wajib diisi" };
  b.exception = "cancelled"; b.version++;
  db.assignments.filter((a) => a.bookingId === id && (a.status === "accepted" || a.status === "offered")).forEach((a) => { a.status = "cancelled"; });
  db.earnings.filter((e) => e.bookingId === id && (e.status === "pending" || e.status === "eligible")).forEach((e) => { e.amount = 0; e.adjustmentNote = "Booking dibatalkan"; });
  if (refund) {
    const paid = (ix.txByBooking.get(id) ?? []).filter((t) => t.status === "success").reduce((s, t) => s + t.amount, 0);
    if (paid > 0) { db.transactions.push({ id: uid("TRX"), bookingId: id, kind: "DP", method: "Manual", amount: -paid, at: iso(now()), status: "refunded", proof: { status: "none" }, manual: true }); b.payment = "refund"; }
  }
  b.notes.unshift({ id: uid("nt"), at: iso(now()), by: ACTOR, text: `Dibatalkan: ${reason}` });
  audit("Booking", id, "Batalkan booking", WORK_LABEL[b.status], `Dibatalkan — ${reason}${refund ? " (refund dicatat)" : ""}`);
  commit();
  return { ok: true, message: `${id} dibatalkan${refund ? " dan refund dicatat" : ""}` };
}

export function markNoShow(id: string): Result {
  const ix = getIndex(); const b = ix.booking.get(id);
  if (!b) return { ok: false, message: "Booking tidak ditemukan" };
  if (b.exception) return { ok: false, message: "Booking sudah tidak aktif" };
  if (Date.parse(b.start) > now()) return { ok: false, message: "Sesi belum dimulai" };
  if (WORK_FLOW_AFTER_SESSION.includes(b.status)) return { ok: false, message: "Sesi sudah tercatat selesai" };
  b.exception = "no_show"; b.version++;
  audit("Booking", id, "Tandai pelanggan tidak hadir", WORK_LABEL[b.status], "Tidak hadir");
  commit();
  return { ok: true, message: `${id} ditandai tidak hadir` };
}
const WORK_FLOW_AFTER_SESSION: WorkStatus[] = ["editing_queue", "editing", "editing_done", "delivered"];

// ---------------- Reschedule ----------------
export function reschedule(id: string, newStart: number, agreed: boolean): Result & { problems?: string[] } {
  const db = getDB(), ix = getIndex();
  const b = ix.booking.get(id);
  if (!b) return { ok: false, message: "Booking tidak ditemukan" };
  if (!agreed) return { ok: false, message: "Konfirmasi bahwa pelanggan sudah menyetujui jadwal baru" };
  if (b.exception) return { ok: false, message: "Booking tidak aktif" };
  if (b.status !== "scheduled") return { ok: false, message: "Hanya sesi yang belum berlangsung yang bisa dijadwalkan ulang" };
  if (newStart < now()) return { ok: false, message: "Jadwal baru sudah lewat" };
  const v = validateReschedule(db, ix, b, newStart);
  if (!v.ok) return { ok: false, message: "Jadwal baru belum bisa disimpan", problems: v.problems };
  const from = { start: b.start, end: b.end };
  b.start = iso(newStart); b.end = iso(v.end); b.finalDue = iso(newStart - db.settings.booking.finalDueDays * DAY); b.version++;
  b.reschedules.unshift({ at: iso(now()), by: ACTOR, from, to: { start: b.start, end: b.end } });
  audit("Booking", id, "Reschedule sesi", from.start, b.start);
  triggerAutomation("rescheduled", b, { type: "customer" });
  db.assignments.filter((a) => a.bookingId === id && a.status === "accepted").forEach((a) => triggerAutomation("fl_rescheduled", b, { type: "freelancer", id: a.freelancerId }));
  void calendar.upsert();
  commit();
  return { ok: true, message: `Jadwal ${id} diperbarui; pelanggan & fotografer diberi tahu` };
}

// ---------------- Penugasan ----------------
export function assign(bookingId: string, freelancerId: string, role: "photographer" | "editor", source: "auto" | "manual" = "manual"): Result {
  const db = getDB(), ix = getIndex();
  const b = ix.booking.get(bookingId);
  const f = ix.fl.get(freelancerId);
  if (!b || !f) return { ok: false, message: "Data tidak ditemukan" };
  if (b.exception) return { ok: false, message: "Booking tidak aktif" };
  const cand = recommend(db, ix, b, role).find((c) => c.f.id === freelancerId);
  if (cand && !cand.available) return { ok: false, message: `${f.name} tidak bisa dipilih: ${cand.reason}` };
  const pkg = ix.pkg.get(b.packageId)!;
  if (role === "photographer") {
    const active = (ix.assignmentsByBooking.get(bookingId) ?? []).filter((a) => a.role === "photographer" && (a.status === "accepted" || a.status === "offered"));
    if (active.length >= pkg.photographers) return { ok: false, message: `Paket ini butuh ${pkg.photographers} fotografer dan sudah terpenuhi` };
    if (active.some((a) => a.freelancerId === freelancerId)) return { ok: false, message: "Freelancer ini sudah ditugaskan" };
  } else {
    db.assignments.filter((a) => a.bookingId === bookingId && a.role === "editor" && a.status !== "cancelled").forEach((a) => (a.status = "cancelled"));
  }
  const mult = pkg.durationMin >= 240 ? 3 : pkg.durationMin >= 120 ? 2 : 1;
  const fee = role === "photographer" ? f.rate * mult : Math.round((f.rate * mult * 0.3) / 25_000) * 25_000;
  const a: Assignment = { id: uid("AS"), bookingId, freelancerId, role, status: role === "editor" ? "accepted" : "offered", fee, createdAt: iso(now()), respondBy: iso(Math.min(Date.parse(b.start) - 6 * HOUR, now() + db.settings.assignment.acceptDeadlineHours * HOUR)), source };
  db.assignments.push(a);
  if (role === "editor") {
    const ph = acceptedPhotographer(ix, bookingId);
    const phEarn = ph && db.earnings.find((e) => e.assignmentId === ph.id);
    if (phEarn && phEarn.kind === "Sesi + editing" && phEarn.status === "pending") { phEarn.kind = "Sesi"; phEarn.amount -= fee; }
    db.earnings.push({ id: uid("ER"), bookingId, freelancerId, assignmentId: a.id, kind: "Editing (alih)", amount: fee, adjustment: 0, status: "pending" });
    audit("Penugasan", bookingId, "Alihkan editing", ph ? ix.fl.get(ph.freelancerId)!.name : "-", f.name);
  } else {
    triggerAutomation("job_offered", b, { type: "freelancer", id: f.id }, { batas_terima: new Date(a.respondBy).toLocaleString("id-ID") });
    audit("Penugasan", bookingId, source === "auto" ? "Penugasan otomatis" : "Tawarkan pekerjaan", undefined, f.name);
    // Freelancer merespons lewat Portal Freelancer (/portal).
  }
  commit();
  return { ok: true, message: role === "editor" ? `Editing ${bookingId} dialihkan ke ${f.name}` : `Penawaran dikirim ke ${f.name} — menunggu diterima di Portal Freelancer` };
}

export function respondAssignment(assignmentId: string, accept: boolean, simulated = false, reason?: string): Result {
  const db = getDB(), ix = getIndex();
  const a = db.assignments.find((x) => x.id === assignmentId);
  if (!a || a.status !== "offered") return { ok: false, message: "Penawaran tidak lagi aktif" };
  const b = ix.booking.get(a.bookingId)!;
  if (accept) {
    const cand = recommend(db, ix, b).find((c) => c.f.id === a.freelancerId);
    if (cand && cand.conflicts.some((c) => c.kind === "overlap" && c.bookingId !== b.id)) { a.status = "declined"; commit(); return { ok: false, message: "Bentrok jadwal saat menerima" }; }
    a.status = "accepted";
    db.earnings.push({ id: uid("ER"), bookingId: b.id, freelancerId: a.freelancerId, assignmentId: a.id, kind: db.settings.assignment.photographerIsEditor && !(ix.assignmentsByBooking.get(b.id) ?? []).some((x) => x.role === "photographer" && x.status === "accepted" && x.id !== a.id) ? "Sesi + editing" : "Sesi", amount: a.fee, adjustment: 0, status: "pending" });
    triggerAutomation("job_confirmed", b, { type: "freelancer", id: a.freelancerId });
    triggerAutomation("photographer_assigned", b, { type: "customer" });
    void calendar.upsert();
    const f = ix.folder.get(b.id); if (f && !f.shared.freelancerIds.includes(a.freelancerId)) f.shared.freelancerIds.push(a.freelancerId);
  } else { a.status = "declined"; a.declineReason = reason; }
  a.respondedAt = iso(now());
  audit("Penugasan", b.id, accept ? "Freelancer menerima penugasan" : "Freelancer menolak penugasan", undefined, ix.fl.get(a.freelancerId)!.name + (reason ? ` — ${reason}` : "") + (simulated ? " (simulasi portal freelancer)" : ""));
  commit();
  return { ok: true, message: accept ? "Penugasan diterima" : "Penugasan ditolak" };
}

export function cancelAssignment(assignmentId: string, reason: string): Result {
  const db = getDB(), ix = getIndex();
  const a = db.assignments.find((x) => x.id === assignmentId);
  if (!a || a.status === "cancelled" || a.status === "declined") return { ok: false, message: "Penugasan sudah tidak aktif" };
  const b = ix.booking.get(a.bookingId)!;
  if (a.role === "photographer" && Date.parse(b.end) < now()) return { ok: false, message: "Sesi sudah berlangsung; ubah editor saja bila perlu" };
  a.status = "cancelled";
  db.earnings.filter((e) => e.assignmentId === a.id && e.status === "pending").forEach((e) => { e.amount = 0; e.adjustmentNote = "Penugasan dibatalkan"; });
  const f = ix.folder.get(b.id); if (f) f.shared.freelancerIds = f.shared.freelancerIds.filter((x) => x !== a.freelancerId);
  audit("Penugasan", b.id, "Batalkan penugasan", ix.fl.get(a.freelancerId)!.name, reason || "-");
  commit();
  return { ok: true, message: "Penugasan dibatalkan; akses folder dicabut" };
}

export function autoAssignCheck(ids: string[]): BulkCheck & { picks: Record<string, string> } {
  const db = getDB(), ix = getIndex();
  const out: BulkCheck & { picks: Record<string, string> } = { valid: [], invalid: [], picks: {} };
  const reserved = new Map<string, [number, number][]>();
  for (const id of ids) {
    const b = ix.booking.get(id);
    if (!b) continue;
    const label = `${b.id} · ${ix.customer.get(b.customerId)!.name}`;
    if (b.exception) { out.invalid.push({ id, label, reason: "Booking tidak aktif" }); continue; }
    if (b.status !== "scheduled") { out.invalid.push({ id, label, reason: "Sesi sudah berjalan/selesai" }); continue; }
    const pkg = ix.pkg.get(b.packageId)!;
    const active = (ix.assignmentsByBooking.get(id) ?? []).filter((a) => a.role === "photographer" && (a.status === "accepted" || a.status === "offered"));
    if (active.length >= pkg.photographers) { out.invalid.push({ id, label, reason: "Fotografer sudah lengkap" }); continue; }
    const s = Date.parse(b.start), e = Date.parse(b.end);
    const c = recommend(db, ix, b).find((x) => x.available && !(reserved.get(x.f.id) ?? []).some(([a2, b2]) => s < b2 + HOUR && a2 < e + HOUR) && !active.some((a) => a.freelancerId === x.f.id));
    if (!c) { out.invalid.push({ id, label, reason: "Tidak ada freelancer yang tersedia di wilayah ini" }); continue; }
    reserved.set(c.f.id, [...(reserved.get(c.f.id) ?? []), [s, e]]);
    out.picks[id] = c.f.id;
    out.valid.push({ id, label: `${label} → ${c.f.name}` });
  }
  return out;
}

export function applyAutoAssign(picks: Record<string, string>): BulkResult {
  const done: string[] = [], failed: BulkResult["failed"] = [];
  for (const [bid, fid] of Object.entries(picks)) {
    const r = assign(bid, fid, "photographer", "auto");
    if (r.ok) done.push(bid); else failed.push({ id: bid, reason: r.message });
  }
  return { done, failed };
}

// ---------------- Pembayaran ----------------
export function verifyProof(txId: string, accept: boolean, note: string): Result {
  const db = getDB(), ix = getIndex();
  const t = db.transactions.find((x) => x.id === txId);
  if (!t || t.status !== "processing") return { ok: false, message: "Bukti ini sudah diproses" };
  if (!accept && !note.trim()) return { ok: false, message: "Tulis alasan penolakan agar pelanggan tahu yang perlu diperbaiki" };
  const b = ix.booking.get(t.bookingId)!;
  if (accept) {
    t.status = "success"; t.proof.status = "accepted"; t.proof.note = note || undefined;
    if (outstanding(getIndex(), b) - 0 <= 0 || paidAfter(b.id) >= b.price.total) b.payment = "paid";
    b.version++;
    triggerAutomation("final_payment_success", b, { type: "customer" });
    db.earnings.filter((e) => e.bookingId === b.id && e.status === "pending").forEach((e) => { if (earningEligible(db, getIndex(), b.id).ok) e.status = "eligible"; });
  } else { t.status = "failed"; t.proof.status = "rejected"; t.proof.note = note; }
  audit("Transaksi", t.id, accept ? "Terima bukti pembayaran" : "Tolak bukti pembayaran", "Menunggu verifikasi", accept ? "Diterima" : `Ditolak — ${note}`, "ok", b.id);
  commit();
  return { ok: true, message: accept ? `Pembayaran ${b.id} terverifikasi` : "Bukti ditolak; pelanggan perlu unggah ulang" };
}
function paidAfter(bookingId: string) {
  return getDB().transactions.filter((t) => t.bookingId === bookingId && (t.status === "success" || t.status === "refunded")).reduce((s, t) => s + t.amount, 0);
}

export function recordManualPayment(bookingId: string, amount: number, method: "Transfer bank" | "Manual", note: string): Result {
  const db = getDB(), ix = getIndex();
  const b = ix.booking.get(bookingId);
  if (!b) return { ok: false, message: "Booking tidak ditemukan" };
  const rest = outstanding(ix, b);
  if (rest <= 0) return { ok: false, message: "Booking sudah lunas" };
  if (!(amount > 0)) return { ok: false, message: "Nominal harus lebih dari 0" };
  if (amount > rest) return { ok: false, message: `Melebihi sisa tagihan (Rp${rest.toLocaleString("id-ID")})` };
  db.transactions.push({ id: uid("TRX"), bookingId, kind: amount === rest ? "FINAL" : "DP", method, amount, at: iso(now()), status: "success", proof: { status: "accepted", note: note || "Dicatat manual oleh admin" }, manual: true });
  if (amount === rest) { b.payment = "paid"; triggerAutomation("final_payment_success", b, { type: "customer" }); }
  b.version++;
  audit("Transaksi", bookingId, "Catat pembayaran manual", undefined, `Rp${amount.toLocaleString("id-ID")} · ${note || "-"}`);
  commit();
  return { ok: true, message: amount === rest ? `${bookingId} lunas` : "Pembayaran sebagian dicatat" };
}

export function sendPaymentReminder(ids: string[]): BulkResult {
  const ix = getIndex();
  const done: string[] = [], failed: BulkResult["failed"] = [];
  for (const id of ids) {
    const b = ix.booking.get(id);
    if (!b) continue;
    if (b.exception) { failed.push({ id, reason: "Booking tidak aktif" }); continue; }
    if (outstanding(ix, b) <= 0) { failed.push({ id, reason: "Sudah lunas" }); continue; }
    const m = triggerAutomation("final_payment_reminder", b, { type: "customer" }, { tenggat: new Date(b.finalDue).toLocaleDateString("id-ID") }, true);
    if (m) done.push(id); else failed.push({ id, reason: "Pengingat dengan isi yang sama sudah terkirim" });
  }
  audit("Booking", `${ids.length} booking`, "Kirim pengingat pelunasan", undefined, `${done.length} terkirim`);
  commit();
  return { done, failed };
}

/** Pembayaran yang masuk setelah reservasi kedaluwarsa: tidak otomatis jadi booking. */
export function resolveLatePayment(rsvId: string, action: "confirm" | "refund"): Result {
  const db = getDB(), ix = getIndex();
  const r = db.reservations.find((x) => x.id === rsvId);
  if (!r || r.status !== "late_payment") return { ok: false, message: "Reservasi ini sudah direkonsiliasi" };
  if (action === "confirm") {
    const loc = ix.loc.get(r.locationId)!;
    const load = db.bookings.filter((b) => b.locationId === r.locationId && !b.exception && Date.parse(b.start) < Date.parse(r.end) && Date.parse(r.start) < Date.parse(b.end)).length;
    if (load >= loc.capacityPerSlot) return { ok: false, message: `Slot sudah penuh (${load}/${loc.capacityPerSlot}). Tawarkan jadwal lain atau refund.` };
    const b = bookingFromReservation(r, ["Rekonsiliasi"], `Dibuat dari ${r.id}: pembayaran masuk setelah reservasi kedaluwarsa.`);
    r.status = "expired";
    audit("Reservasi", r.id, "Rekonsiliasi: buat booking dari pembayaran terlambat", undefined, b.id);
    commit();
    const id = b.id;
    return { ok: true, message: `Booking ${id} dibuat (slot masih tersedia)` };
  }
  r.status = "expired";
  db.transactions.push({ id: uid("TRX"), bookingId: r.id, kind: "DP", method: "QRIS", amount: -r.amount, at: iso(now()), status: "refunded", gatewayRef: "rfd_sim", proof: { status: "none" }, manual: false });
  audit("Reservasi", r.id, "Rekonsiliasi: refund pembayaran terlambat", undefined, `Rp${r.amount.toLocaleString("id-ID")}`);
  commit();
  return { ok: true, message: "Refund dicatat (simulasi gateway)" };
}

export function resendInvoice(bookingId: string, via: "WhatsApp" | "Email"): Result {
  const db = getDB();
  const inv = db.invoices.find((i) => i.bookingId === bookingId);
  if (!inv) return { ok: false, message: "Invoice tidak ditemukan" };
  if (via === "Email" && db.integrations.find((i) => i.key === "email")!.status === "disconnected") return { ok: false, message: "Email transaksional belum dihubungkan (Pengaturan → Integrasi)" };
  if (!inv.sentVia.includes(via)) inv.sentVia.push(via);
  const b = getIndex().booking.get(bookingId)!;
  if (via === "WhatsApp") {
    const c = getIndex().customer.get(b.customerId)!;
    const m: MessageLog = { id: uid("WA"), bookingId, recipient: "customer", recipientId: c.id, name: c.name, phone: c.phone, event: "Kirim ulang invoice", at: iso(now()), status: "queued", attempts: 1, idempotencyKey: `${bookingId}:invoice:${Date.now()}`, body: `Invoice ${inv.id} untuk ${bookingId}.` };
    db.messages.unshift(m); void deliver(m.id);
  }
  audit("Invoice", inv.id, `Kirim ulang via ${via}`);
  commit();
  return { ok: true, message: `Invoice ${inv.id} masuk antrean ${via}` };
}

// ---------------- Tracking pelanggan ----------------
export function regenerateTracking(bookingId: string): Result {
  const b = getIndex().booking.get(bookingId); if (!b) return { ok: false, message: "Tidak ditemukan" };
  b.trackingToken = Array.from({ length: 24 }, () => "abcdefghjkmnpqrstuvwxyz23456789"[Math.floor(Math.random() * 31)]).join(""); b.trackingRevoked = false; b.version++;
  audit("Tracking", bookingId, "Buat ulang link tracking", "token lama dicabut", "token baru");
  commit();
  return { ok: true, message: "Link lama tidak berlaku; link baru dibuat" };
}
export function revokeTracking(bookingId: string): Result {
  const b = getIndex().booking.get(bookingId); if (!b) return { ok: false, message: "Tidak ditemukan" };
  b.trackingRevoked = true; audit("Tracking", bookingId, "Cabut link tracking"); commit();
  return { ok: true, message: "Link tracking dicabut" };
}

// ---------------- Folder Drive ----------------
export async function retryFolder(bookingId: string): Promise<Result> {
  const f = getIndex().folder.get(bookingId);
  if (!f) return { ok: false, message: "Folder tidak ditemukan" };
  f.status = "pending"; f.error = undefined; commit();
  const r = await drive.createFolder();
  const f2 = getIndex().folder.get(bookingId)!;
  if (r.ok) { f2.driveId = r.driveId; f2.status = "ok"; f2.lastSync = iso(now()); audit("Folder", bookingId, "Buat ulang folder Drive (simulasi)", "Gagal", "Berhasil"); commit(); return { ok: true, message: "Folder dibuat (adapter simulasi)" }; }
  f2.status = "failed"; f2.error = r.error; audit("Folder", bookingId, "Buat ulang folder Drive (simulasi)", undefined, r.error, "failed"); commit();
  return { ok: false, message: r.error };
}
export async function fixFolderPermission(bookingId: string): Promise<Result> {
  const f = getIndex().folder.get(bookingId);
  if (!f) return { ok: false, message: "Folder tidak ditemukan" };
  await drive.grant();
  const b = getIndex().booking.get(bookingId)!;
  f.status = "ok"; f.error = undefined; f.shared.customer = ["editing", "editing_done", "delivered"].includes(b.status);
  f.shared.freelancerIds = (getIndex().assignmentsByBooking.get(bookingId) ?? []).filter((a) => a.status === "accepted").map((a) => a.freelancerId);
  audit("Folder", bookingId, "Perbaiki hak akses folder (simulasi)");
  commit();
  return { ok: true, message: "Hak akses diselaraskan dengan penugasan" };
}
export async function syncFolder(bookingId: string): Promise<Result> {
  const f = getIndex().folder.get(bookingId); if (!f) return { ok: false, message: "Folder tidak ditemukan" };
  await drive.sync();
  const b = getIndex().booking.get(bookingId)!;
  f.counts.raw = b.rawFiles; f.counts.edited = b.editedFiles; f.lastSync = iso(now()); if (f.status === "sync_stale") f.status = "ok";
  commit();
  return { ok: true, message: "Jumlah file diperbarui dari Drive (simulasi)" };
}
export function setFolderShare(bookingId: string, customer: boolean): Result {
  const f = getIndex().folder.get(bookingId); if (!f) return { ok: false, message: "Folder tidak ditemukan" };
  f.shared.customer = customer; audit("Folder", bookingId, customer ? "Beri akses pelanggan ke hasil editing" : "Cabut akses pelanggan"); commit();
  return { ok: true, message: customer ? "Pelanggan bisa membuka 04. Hasil Editing" : "Akses pelanggan dicabut" };
}
export function recordUpload(bookingId: string, sub: "raw" | "edited", count: number): Result {
  const ix = getIndex(); const b = ix.booking.get(bookingId); const f = ix.folder.get(bookingId);
  if (!b || !f) return { ok: false, message: "Tidak ditemukan" };
  if (f.status === "failed") return { ok: false, message: "Folder belum ada di Drive" };
  if (sub === "raw") b.rawFiles += count; else b.editedFiles += count;
  f.counts[sub] = sub === "raw" ? b.rawFiles : b.editedFiles; f.lastSync = iso(now()); b.version++;
  audit("Folder", bookingId, `Catat upload ${count} file ${sub === "raw" ? "mentah" : "hasil edit"}`);
  commit();
  return { ok: true, message: "Jumlah file diperbarui" };
}

// ---------------- Inbox ----------------
export function replyConversation(convId: string, text: string): Result {
  const db = getDB(); const c = db.conversations.find((x) => x.id === convId);
  if (!c) return { ok: false, message: "Percakapan tidak ditemukan" };
  if (!text.trim()) return { ok: false, message: "Pesan kosong" };
  const mid = uid("m");
  c.messages.push({ id: mid, from: "admin", text: text.trim(), at: iso(now()), status: "queued" }); c.status = "handled"; c.lastAt = iso(now());
  const cust = getIndex().customer.get(c.customerId)!;
  void whatsapp.send({ phone: cust.phone }).then((r) => { const m = c.messages.find((x) => x.id === mid); if (m) { m.status = r.ok ? "delivered" : "failed"; commit(); } });
  audit("Inbox", convId, "Balas pelanggan");
  commit();
  return { ok: true, message: "Balasan masuk antrean WhatsApp (simulasi)" };
}
export function setConversationStatus(convId: string, status: "unread" | "needs_reply" | "handled") {
  const c = getDB().conversations.find((x) => x.id === convId); if (!c) return; c.status = status; commit();
}
export function addConversationNote(convId: string, text: string) {
  const c = getDB().conversations.find((x) => x.id === convId); if (!c || !text.trim()) return;
  c.internalNotes.push({ id: uid("n"), at: iso(now()), by: ACTOR, text }); commit();
}

// ---------------- Otomatisasi ----------------
export function updateAutomation(id: string, patch: Partial<Pick<AutomationRule, "enabled" | "body" | "delay">>): Result {
  const r = getDB().automations.find((x) => x.id === id); if (!r) return { ok: false, message: "Aturan tidak ditemukan" };
  if (patch.body !== undefined) {
    const unknown = Array.from(patch.body.matchAll(/\{(\w+)\}/g)).map((m) => m[1]!).filter((k) => !VARIABLES.includes(k));
    if (unknown.length) return { ok: false, message: `Variabel tidak dikenal: ${unknown.map((u) => `{${u}}`).join(", ")}` };
  }
  const before = r.enabled; Object.assign(r, patch);
  audit("Otomatisasi", r.label, patch.enabled !== undefined ? (patch.enabled ? "Aktifkan" : "Nonaktifkan") : "Ubah isi pesan", String(before), String(r.enabled));
  commit();
  return { ok: true, message: "Aturan otomatisasi disimpan" };
}
export const VARIABLES = ["nama", "booking_id", "paket", "lokasi", "titik_temu", "jadwal", "link_tracking", "fotografer", "bisnis", "sisa", "tenggat", "freelancer", "batas_terima", "deadline", "honor", "rekening", "referensi"];
export const previewTemplate = (body: string, bookingId?: string) => fill(body, bookingId ? getIndex().booking.get(bookingId) : getDB().bookings.find((b) => !b.exception && b.status === "editing"), { freelancer: "Raka Pratama", batas_terima: "4 Des 2026 18.00", deadline: "10 Des 2026", honor: "Rp350.000", rekening: "BCA •••• 2231", referensi: "disb_sim_x1", tenggat: "5 Des 2026" });

// ---------------- Honor & payout ----------------
export function adjustEarning(id: string, delta: number, note: string): Result {
  const e = getDB().earnings.find((x) => x.id === id);
  if (!e) return { ok: false, message: "Tidak ditemukan" };
  if (e.status === "paid" || e.status === "in_batch") return { ok: false, message: "Honor sudah diproses; buat penyesuaian di periode berikutnya" };
  if (!note.trim()) return { ok: false, message: "Alasan penyesuaian wajib diisi" };
  if (e.amount + e.adjustment + delta < 0) return { ok: false, message: "Total honor tidak boleh negatif" };
  const before = e.amount + e.adjustment; e.adjustment += delta; e.adjustmentNote = note;
  audit("Honor", id, "Penyesuaian honor", `Rp${before.toLocaleString("id-ID")}`, `Rp${(e.amount + e.adjustment).toLocaleString("id-ID")} — ${note}`);
  commit();
  return { ok: true, message: "Penyesuaian disimpan" };
}

export function payoutCheck(earningIds: string[]): BulkCheck & { byFreelancer: Map<string, Earning[]> } {
  const db = getDB(), ix = getIndex();
  const out: BulkCheck & { byFreelancer: Map<string, Earning[]> } = { valid: [], invalid: [], byFreelancer: new Map() };
  for (const id of earningIds) {
    const e = db.earnings.find((x) => x.id === id);
    if (!e) continue;
    const f = ix.fl.get(e.freelancerId)!;
    const label = `${e.bookingId} · ${f.name}`;
    const el = earningEligible(db, ix, e.bookingId);
    if (e.status !== "eligible") { out.invalid.push({ id, label, reason: e.status === "paid" ? "Sudah dibayar" : e.status === "in_batch" ? "Sedang diproses di batch lain" : el.ok ? "Belum memenuhi syarat" : el.reason }); continue; }
    if (!el.ok) { out.invalid.push({ id, label, reason: el.reason }); continue; }
    if (!f.bank.verified) { out.invalid.push({ id, label, reason: "Rekening freelancer belum terverifikasi" }); continue; }
    if (e.amount + e.adjustment <= 0) { out.invalid.push({ id, label, reason: "Nominal 0" }); continue; }
    out.valid.push({ id, label });
    out.byFreelancer.set(f.id, [...(out.byFreelancer.get(f.id) ?? []), e]);
  }
  return out;
}

/** Membuat batch, lalu memproses setiap freelancer lewat adapter gateway simulasi. Status "paid" hanya setelah adapter mengonfirmasi. */
export function createPayoutBatch(earningIds: string[]): Result & { batchId?: string } {
  const db = getDB(), ix = getIndex();
  const chk = payoutCheck(earningIds);
  if (!chk.valid.length) return { ok: false, message: "Tidak ada honor yang valid untuk dibayar" };
  const id = `PB-${new Date(now()).toISOString().slice(0, 10).replace(/-/g, "")}-${(db.batches.length + 1).toString().padStart(2, "0")}`;
  const items = Array.from(chk.byFreelancer.entries()).map(([fid, es]) => { es.forEach((e) => { e.status = "in_batch"; e.batchId = id; }); return { freelancerId: fid, earningIds: es.map((e) => e.id), total: es.reduce((s, e) => s + e.amount + e.adjustment, 0), fee: 2_500, status: "processing" as const, ref: "" }; });
  db.batches.unshift({ id, createdAt: iso(now()), createdBy: ACTOR, status: "processing", items });
  audit("PayoutBatch", id, "Buat batch payout", undefined, `${items.length} freelancer · Rp${items.reduce((s, i) => s + i.total, 0).toLocaleString("id-ID")}`);
  commit();
  void processBatch(id, items.map((i) => i.freelancerId));
  return { ok: true, message: `Batch ${id} diproses`, batchId: id };
}

async function processBatch(batchId: string, freelancerIds: string[]) {
  await Promise.all(freelancerIds.map(async (fid) => {
    const f = getIndex().fl.get(fid)!;
    const r = await gateway.disburse({ bankVerified: f.bank.verified });
    const batch = getDB().batches.find((b) => b.id === batchId)!;
    const item = batch.items.find((i) => i.freelancerId === fid)!;
    if (r.ok) {
      item.status = "paid"; item.ref = r.ref;
      getDB().earnings.filter((e) => item.earningIds.includes(e.id)).forEach((e) => (e.status = "paid"));
      const b = getIndex().booking.get(getDB().earnings.find((e) => e.id === item.earningIds[0])!.bookingId)!;
      triggerAutomation("earning_paid", b, { type: "freelancer", id: fid }, { honor: "Rp" + item.total.toLocaleString("id-ID"), rekening: `${f.bank.name} •••• ${f.bank.last4}`, referensi: r.ref });
    } else {
      item.status = "failed"; item.reason = r.error;
      getDB().earnings.filter((e) => item.earningIds.includes(e.id)).forEach((e) => (e.status = "failed"));
    }
    commit();
  }));
  const batch = getDB().batches.find((b) => b.id === batchId)!;
  batch.status = batch.items.some((i) => i.status === "failed") ? "partial" : "completed";
  audit("PayoutBatch", batchId, "Batch payout selesai", undefined, `${batch.items.filter((i) => i.status === "paid").length} berhasil, ${batch.items.filter((i) => i.status === "failed").length} gagal`, batch.status === "partial" ? "partial" : "ok");
  commit();
}

export function retryPayoutItems(batchId: string): Result {
  const db = getDB();
  const batch = db.batches.find((b) => b.id === batchId);
  if (!batch) return { ok: false, message: "Batch tidak ditemukan" };
  const failed = batch.items.filter((i) => i.status === "failed");
  if (!failed.length) return { ok: false, message: "Tidak ada item gagal" };
  failed.forEach((i) => { i.status = "processing"; i.reason = undefined; db.earnings.filter((e) => i.earningIds.includes(e.id)).forEach((e) => (e.status = "in_batch")); });
  batch.status = "processing";
  audit("PayoutBatch", batchId, "Proses ulang item gagal", undefined, `${failed.length} freelancer`);
  commit();
  void processBatch(batchId, failed.map((i) => i.freelancerId));
  return { ok: true, message: `${failed.length} item diproses ulang` };
}

export function verifyBank(freelancerId: string): Result {
  const f = getIndex().fl.get(freelancerId); if (!f) return { ok: false, message: "Tidak ditemukan" };
  f.bank.verified = true; audit("Freelancer", freelancerId, "Verifikasi rekening", "Belum", `${f.bank.name} •••• ${f.bank.last4}`); commit();
  return { ok: true, message: "Rekening ditandai terverifikasi" };
}

// ---------------- Pengeluaran ----------------
export function saveExpense(e: Omit<Expense, "id"> & { id?: string }): Result {
  const db = getDB();
  if (!(e.amount > 0)) return { ok: false, message: "Nominal harus lebih dari 0" };
  if (!e.note.trim()) return { ok: false, message: "Keterangan wajib diisi" };
  if (e.category === "Freelancer tambahan" && e.bookingId && db.earnings.some((x) => x.bookingId === e.bookingId && x.amount > 0))
    return { ok: false, message: "Honor freelancer untuk booking ini sudah tercatat di modul Honor — jangan dicatat ganda sebagai pengeluaran" };
  if (e.id) { const x = db.expenses.find((y) => y.id === e.id)!; Object.assign(x, e); audit("Pengeluaran", x.id, "Ubah pengeluaran"); }
  else { const id = uid("EX"); db.expenses.unshift({ ...e, id }); audit("Pengeluaran", id, "Catat pengeluaran", undefined, `${e.category} Rp${e.amount.toLocaleString("id-ID")}`); }
  commit();
  return { ok: true, message: "Pengeluaran disimpan" };
}
export function approveExpense(id: string) { const x = getDB().expenses.find((y) => y.id === id); if (!x) return; x.status = "Disetujui"; audit("Pengeluaran", id, "Setujui pengeluaran"); commit(); }
export function deleteExpense(id: string): Result {
  const db = getDB(); const x = db.expenses.find((y) => y.id === id);
  if (!x) return { ok: false, message: "Tidak ditemukan" };
  if (x.status === "Disetujui") return { ok: false, message: "Pengeluaran yang sudah disetujui tidak bisa dihapus" };
  db.expenses = db.expenses.filter((y) => y.id !== id); audit("Pengeluaran", id, "Hapus draf pengeluaran"); commit();
  return { ok: true, message: "Draf dihapus" };
}

// ---------------- Katalog ----------------
export function saveLocation(l: Location): Result {
  const db = getDB();
  if (!l.name.trim()) return { ok: false, message: "Nama lokasi wajib diisi" };
  if (l.openHour >= l.closeHour) return { ok: false, message: "Jam tutup harus setelah jam buka" };
  if (l.capacityPerSlot < 1) return { ok: false, message: "Kapasitas minimal 1" };
  const ex = db.locations.find((x) => x.id === l.id);
  if (ex) {
    if (ex.active && !l.active) {
      const upcoming = db.bookings.filter((b) => b.locationId === l.id && !b.exception && Date.parse(b.start) > now()).length;
      if (upcoming) return { ok: false, message: `Masih ada ${upcoming} sesi mendatang di lokasi ini. Pindahkan atau selesaikan dulu.` };
    }
    Object.assign(ex, l); audit("Lokasi", l.id, "Ubah lokasi");
  } else { db.locations.push(l); audit("Lokasi", l.id, "Tambah lokasi", undefined, l.name); }
  commit();
  return { ok: true, message: "Lokasi disimpan" };
}
export function setPackagePrice(pkgId: string, locationId: string, price: number, active: boolean): Result {
  const p = getDB().packages.find((x) => x.id === pkgId); if (!p) return { ok: false, message: "Paket tidak ditemukan" };
  if (!(price > 0)) return { ok: false, message: "Harga harus lebih dari 0" };
  const pl = p.locations.find((x) => x.locationId === locationId);
  const before = pl?.price;
  if (pl) { pl.price = price; pl.active = active; } else p.locations.push({ locationId, price, active });
  audit("Paket", pkgId, "Ubah harga per lokasi", before ? `Rp${before.toLocaleString("id-ID")}` : "-", `Rp${price.toLocaleString("id-ID")} (booking lama tetap memakai snapshot harga)`);
  commit();
  return { ok: true, message: "Harga baru berlaku untuk booking berikutnya" };
}
export function savePackageMeta(pkgId: string, patch: Partial<Pick<DB["packages"][number], "name" | "description" | "durationMin" | "photos" | "edited" | "etaDays" | "active" | "facilities">>): Result {
  const p = getDB().packages.find((x) => x.id === pkgId); if (!p) return { ok: false, message: "Paket tidak ditemukan" };
  if (patch.durationMin !== undefined && patch.durationMin < 15) return { ok: false, message: "Durasi minimal 15 menit" };
  if (patch.facilities) patch.facilities = patch.facilities.map((f) => f.trim()).filter(Boolean).slice(0, 12);
  Object.assign(p, patch); audit("Paket", pkgId, "Ubah detail paket"); commit();
  return { ok: true, message: "Paket disimpan" };
}
export function saveAddOn(a: AddOn): Result {
  const db = getDB(); if (!a.name.trim() || !(a.price > 0)) return { ok: false, message: "Nama dan harga wajib diisi" };
  const ex = db.addOns.find((x) => x.id === a.id); if (ex) Object.assign(ex, a); else db.addOns.push(a);
  db.packages.forEach((p) => { p.addOnIds = db.addOns.filter((x) => x.packageIds.includes(p.id)).map((x) => x.id); });
  audit("Add-on", a.id, ex ? "Ubah add-on" : "Tambah add-on"); commit();
  return { ok: true, message: "Add-on disimpan" };
}
export function savePromo(p: Promo): Result {
  const db = getDB();
  if (!/^[A-Z0-9]{4,16}$/.test(p.code)) return { ok: false, message: "Kode 4–16 huruf kapital/angka" };
  if (db.promos.some((x) => x.code === p.code && x.id !== p.id)) return { ok: false, message: "Kode sudah dipakai" };
  if (p.type === "percent" && (p.value <= 0 || p.value > 90)) return { ok: false, message: "Persentase 1–90%" };
  if (p.end < p.start) return { ok: false, message: "Tanggal berakhir sebelum tanggal mulai" };
  const ex = db.promos.find((x) => x.id === p.id); if (ex) Object.assign(ex, p); else db.promos.push(p);
  audit("Promo", p.code, ex ? "Ubah promo" : "Buat promo"); commit();
  return { ok: true, message: "Promo disimpan" };
}
export function savePortfolio(p: PortfolioCollection): Result {
  const db = getDB(); if (!p.title.trim()) return { ok: false, message: "Judul wajib diisi" };
  const ex = db.portfolio.find((x) => x.id === p.id); if (ex) Object.assign(ex, p); else db.portfolio.push(p);
  audit("Portfolio", p.id, ex ? "Ubah koleksi" : "Tambah koleksi"); commit();
  return { ok: true, message: "Koleksi disimpan" };
}
export function moveCollection(id: string, dir: -1 | 1) {
  const list = getDB().portfolio.sort((a, b) => a.order - b.order); const i = list.findIndex((x) => x.id === id); const j = i + dir;
  if (j < 0 || j >= list.length) return; const t = list[i]!.order; list[i]!.order = list[j]!.order; list[j]!.order = t; commit();
}
export function saveEvent(ev: PhotoEvent): Result {
  const db = getDB();
  if (!ev.name.trim()) return { ok: false, message: "Nama event wajib diisi" };
  if (ev.end < ev.start) return { ok: false, message: "Tanggal selesai sebelum tanggal mulai" };
  const ex = db.events.find((x) => x.id === ev.id); if (ex) Object.assign(ex, ev); else db.events.push(ev);
  audit("Event", ev.id, ex ? "Ubah event" : "Buat event", undefined, ev.name); commit();
  return { ok: true, message: "Event disimpan" };
}
export function toggleRegion(id: string): Result {
  const db = getDB(); const r = db.regions.find((x) => x.id === id); if (!r) return { ok: false, message: "Tidak ditemukan" };
  if (r.active) {
    const n = db.bookings.filter((b) => !b.exception && Date.parse(b.start) > now() && getIndex().loc.get(b.locationId)!.regionId === id).length;
    if (n) return { ok: false, message: `${n} sesi mendatang di ${r.city}. Wilayah tetap aktif sampai sesi selesai.` };
  }
  r.active = !r.active; audit("Wilayah", id, r.active ? "Aktifkan wilayah" : "Nonaktifkan wilayah", undefined, r.city); commit();
  return { ok: true, message: r.active ? `${r.city} dibuka untuk booking` : `${r.city} ditutup untuk booking baru` };
}
export function saveFreelancer(f: Freelancer): Result {
  const db = getDB();
  if (!f.name.trim()) return { ok: false, message: "Nama wajib diisi" };
  if (!f.coverage.length) return { ok: false, message: "Pilih minimal satu wilayah layanan" };
  if (!f.skills.length) return { ok: false, message: "Pilih minimal satu jenis layanan" };
  const ex = db.freelancers.find((x) => x.id === f.id);
  if (ex && ex.active && !f.active) {
    const n = db.assignments.filter((a) => a.freelancerId === f.id && (a.status === "accepted" || a.status === "offered") && Date.parse(getIndex().booking.get(a.bookingId)!.start) > now()).length;
    if (n) return { ok: false, message: `Masih ada ${n} penugasan mendatang. Alihkan dulu sebelum menonaktifkan.` };
  }
  if (ex) Object.assign(ex, f); else db.freelancers.push(f);
  audit("Freelancer", f.id, ex ? "Ubah profil freelancer" : "Tambah freelancer", undefined, f.name); commit();
  return { ok: true, message: "Freelancer disimpan" };
}
export function saveCustomer(c: Customer): Result {
  const db = getDB(); const ex = db.customers.find((x) => x.id === c.id); if (!ex) return { ok: false, message: "Tidak ditemukan" };
  if (!c.name.trim()) return { ok: false, message: "Nama wajib diisi" };
  Object.assign(ex, c); audit("Pelanggan", c.id, "Ubah data pelanggan"); commit();
  return { ok: true, message: "Data pelanggan disimpan" };
}
export function mergeCustomers(keepId: string, dupId: string): Result {
  const db = getDB();
  const keep = db.customers.find((c) => c.id === keepId), dup = db.customers.find((c) => c.id === dupId);
  if (!keep || !dup) return { ok: false, message: "Tidak ditemukan" };
  const moved = db.bookings.filter((b) => b.customerId === dupId); moved.forEach((b) => (b.customerId = keepId));
  db.conversations.filter((c) => c.customerId === dupId).forEach((c) => (c.customerId = keepId));
  db.customers = db.customers.filter((c) => c.id !== dupId);
  keep.possibleDuplicateOf = undefined;
  audit("Pelanggan", keepId, "Gabungkan data pelanggan", dup.name, `${keep.name} (+${moved.length} booking)`); commit();
  return { ok: true, message: `Digabung; ${moved.length} booking dipindahkan` };
}
export function dismissDuplicate(id: string) { const c = getDB().customers.find((x) => x.id === id); if (c) { c.possibleDuplicateOf = undefined; audit("Pelanggan", id, "Tandai bukan duplikat"); commit(); } }

// ---------------- Pengaturan ----------------
export function saveSettings<K extends keyof Settings>(section: K, patch: Partial<Settings[K]>): Result {
  const s = getDB().settings[section];
  if (section === "booking") {
    const p = patch as Partial<Settings["booking"]>;
    if (p.dpPercent !== undefined && (p.dpPercent < 10 || p.dpPercent > 100)) return { ok: false, message: "DP 10–100%" };
    if (p.reservationMinutes !== undefined && (p.reservationMinutes < 15 || p.reservationMinutes > 1440)) return { ok: false, message: "Batas reservasi 15 menit – 24 jam" };
  }
  const before = JSON.stringify(s); Object.assign(s, patch);
  audit("Pengaturan", section, "Ubah pengaturan", before.slice(0, 80), JSON.stringify(patch).slice(0, 120)); commit();
  return { ok: true, message: "Pengaturan disimpan. Berlaku untuk transaksi berikutnya." };
}
export async function testIntegration(key: IntegrationKey): Promise<Result> {
  const i = getDB().integrations.find((x) => x.key === key)!;
  if (i.status === "disconnected") return { ok: false, message: `${i.name} belum dihubungkan` };
  await gateway.test();
  i.lastSync = iso(now()); audit("Integrasi", key, "Uji koneksi (adapter simulasi)"); commit();
  return { ok: true, message: `${i.name}: adapter simulasi merespons. Belum ada koneksi ke layanan sungguhan.` };
}
export function setIntegrationSimulated(key: IntegrationKey, on: boolean) {
  const i = getDB().integrations.find((x) => x.key === key)!; i.status = on ? "simulated" : "disconnected"; i.lastSync = iso(now());
  audit("Integrasi", key, on ? "Aktifkan adapter simulasi" : "Putuskan integrasi"); commit();
}
export function inviteUser(name: string, email: string, permissions: string[]): Result {
  const db = getDB();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, message: "Email tidak valid" };
  if (db.users.some((u) => u.email === email)) return { ok: false, message: "Email sudah terdaftar" };
  const u: TenantUser = { id: uid("us"), name: name || email, email, role: "Tenant Admin", permissions, active: true, lastActive: "" };
  db.users.push(u); audit("Pengguna", u.id, "Undang admin", undefined, `${email} · ${permissions.length} izin`); commit();
  return { ok: true, message: `Undangan dicatat untuk ${email} (email belum terhubung — kirim tautan manual)` };
}
export function updateUser(id: string, patch: Partial<Pick<TenantUser, "permissions" | "active">>): Result {
  const u = getDB().users.find((x) => x.id === id); if (!u) return { ok: false, message: "Tidak ditemukan" };
  if (u.role === "Tenant Owner") return { ok: false, message: "Hak akses owner tidak bisa diubah" };
  Object.assign(u, patch); audit("Pengguna", id, patch.active === false ? "Nonaktifkan admin" : "Ubah hak akses"); commit();
  return { ok: true, message: "Hak akses diperbarui" };
}
export function markNotifications(ids: string[], read = true) { getDB().notifications.forEach((n) => { if (ids.includes(n.id)) n.read = read; }); commit(); }

export { MIN, DAY };


// ---------------- Portal freelancer ----------------
/** Tahap yang boleh diubah freelancer sendiri. Pengiriman foto ke pelanggan tetap oleh admin (butuh cek pelunasan). */
export const FREELANCER_STEPS: WorkStatus[] = ["in_session", "session_done", "editing_queue", "editing", "editing_done"];
const flName = (fid: string) => `${getIndex().fl.get(fid)?.name ?? fid} (portal freelancer)`;

function notifyAdmin(kind: "assignment" | "editing" | "system", title: string, body: string, href: string) {
  getDB().notifications.unshift({ id: uid("nt"), at: iso(now()), kind, title, body, href, read: false });
}

export function flRespond(fid: string, assignmentId: string, accept: boolean, reason = ""): Result {
  const db = getDB(), ix = getIndex();
  const a = db.assignments.find((x) => x.id === assignmentId);
  if (!a || a.freelancerId !== fid) return { ok: false, message: "Penawaran ini bukan untuk Anda" };
  if (a.status !== "offered") return { ok: false, message: "Penawaran sudah tidak aktif" };
  if (Date.parse(a.respondBy) < now()) return { ok: false, message: "Batas waktu respons sudah lewat — hubungi admin" };
  if (!accept && !reason.trim()) return { ok: false, message: "Tulis alasan menolak agar admin bisa mencari pengganti" };
  const r = asActor(flName(fid), () => respondAssignment(assignmentId, accept, false, reason.trim() || undefined));
  if (r.ok && !accept) { notifyAdmin("assignment", "Penugasan ditolak freelancer", `${a.bookingId} · ${ix.fl.get(fid)!.name}: ${reason}`, "/penugasan?view=declined"); commit(); }
  return r.ok ? { ok: true, message: accept ? "Pekerjaan diterima. Jadwal & akses folder sudah ditambahkan." : "Penolakan dikirim ke admin" } : r;
}

export function flRole(fid: string, bookingId: string): { photographer: boolean; editor: boolean } {
  const ix = getIndex();
  const list = (ix.assignmentsByBooking.get(bookingId) ?? []).filter((a) => a.freelancerId === fid && a.status === "accepted");
  const ed = editorOf(ix, bookingId);
  return { photographer: list.some((a) => a.role === "photographer"), editor: ed?.freelancerId === fid };
}

export function flTransition(fid: string, bookingId: string, to: WorkStatus): Result {
  const role = flRole(fid, bookingId);
  if (!role.photographer && !role.editor) return { ok: false, message: "Anda tidak ditugaskan pada booking ini" };
  if (!FREELANCER_STEPS.includes(to)) return { ok: false, message: "Tahap ini hanya bisa diubah admin" };
  const editingStep = to === "editing" || to === "editing_done" || to === "editing_queue";
  if (editingStep && !role.editor) return { ok: false, message: "Editing booking ini dialihkan ke editor lain" };
  if (!editingStep && !role.photographer) return { ok: false, message: "Hanya fotografer sesi yang bisa mengubah status sesi" };
  const r = asActor(flName(fid), () => applyTransition([bookingId], to));
  if (r.done.length) {
    if (to === "editing_done") { notifyAdmin("editing", "Editing selesai — siap dikirim", `${bookingId} · ${getIndex().fl.get(fid)!.name}`, "/pengiriman"); commit(); }
    return { ok: true, message: `Status diperbarui: ${WORK_LABEL[to]}` };
  }
  const why = r.failed[0]?.reason ?? "Tidak bisa diubah";
  return { ok: false, message: /lunas|pelunasan|pembayaran/i.test(why) ? "Menunggu konfirmasi admin" : why };
}

export function flUpload(fid: string, bookingId: string, sub: "raw" | "edited", count: number): Result {
  const role = flRole(fid, bookingId);
  if (sub === "raw" && !role.photographer) return { ok: false, message: "Hanya fotografer sesi yang mengunggah foto mentah" };
  if (sub === "edited" && !role.editor) return { ok: false, message: "Hanya editor yang mengunggah hasil editing" };
  if (!(count > 0)) return { ok: false, message: "Jumlah file harus lebih dari 0" };
  return asActor(flName(fid), () => recordUpload(bookingId, sub, count));
}

export function flSetAvailability(fid: string, patch: { offDays?: number[]; blockedDates?: string[]; maxSessionsPerDay?: number; maxEditing?: number }): Result {
  const db = getDB(), ix = getIndex();
  const f = ix.fl.get(fid); if (!f) return { ok: false, message: "Tidak ditemukan" };
  if (patch.maxSessionsPerDay !== undefined && (patch.maxSessionsPerDay < 1 || patch.maxSessionsPerDay > 12)) return { ok: false, message: "Kapasitas sesi 1–12 per hari" };
  if (patch.maxEditing !== undefined && (patch.maxEditing < 0 || patch.maxEditing > 20)) return { ok: false, message: "Kapasitas editing 0–20" };
  // Tanggal yang sudah ada sesi diterima tidak bisa diblokir.
  if (patch.blockedDates) {
    const busy = new Set((ix.assignmentsByFreelancer.get(fid) ?? []).filter((a) => a.status === "accepted" && a.role === "photographer").map((a) => { const b = ix.booking.get(a.bookingId)!; return b.exception ? "" : new Intl.DateTimeFormat("en-CA", { timeZone: ix.region.get(ix.loc.get(b.locationId)!.regionId)!.tz }).format(Date.parse(b.start)); }));
    const clash = patch.blockedDates.filter((d) => busy.has(d) && !(f.blockedDates ?? []).includes(d));
    if (clash.length) return { ok: false, message: `Sudah ada sesi diterima pada ${clash.join(", ")}. Minta admin mengalihkan dulu.` };
  }
  const before = JSON.stringify({ offDays: f.offDays, blockedDates: f.blockedDates, maxSessionsPerDay: f.maxSessionsPerDay, maxEditing: f.maxEditing });
  Object.assign(f, patch);
  asActor(flName(fid), () => audit("Freelancer", fid, "Ubah ketersediaan", before, JSON.stringify(patch)));
  commit();
  void db;
  return { ok: true, message: "Ketersediaan diperbarui. Rekomendasi penugasan admin langsung mengikuti." };
}

export function flUpdateBank(fid: string, bank: { name: string; last4: string; holder: string }): Result {
  const f = getIndex().fl.get(fid); if (!f) return { ok: false, message: "Tidak ditemukan" };
  if (!/^\d{4}$/.test(bank.last4)) return { ok: false, message: "Isi 4 digit terakhir nomor rekening" };
  if (!bank.holder.trim()) return { ok: false, message: "Nama pemilik rekening wajib diisi" };
  const before = `${f.bank.name} •••• ${f.bank.last4}`;
  f.bank = { ...bank, verified: false };
  asActor(flName(fid), () => audit("Freelancer", fid, "Ganti rekening (perlu verifikasi admin)", before, `${bank.name} •••• ${bank.last4}`));
  notifyAdmin("system", "Freelancer mengganti rekening", `${f.name} · ${bank.name} •••• ${bank.last4} — perlu verifikasi`, `/freelancer?id=${fid}`);
  commit();
  return { ok: true, message: "Rekening disimpan. Payout ditahan sampai admin memverifikasi." };
}

export function flUpdateProfile(fid: string, patch: { phone?: string; email?: string; coverage?: string[]; skills?: Freelancer["skills"]; canEdit?: boolean }): Result {
  const f = getIndex().fl.get(fid); if (!f) return { ok: false, message: "Tidak ditemukan" };
  if (patch.phone !== undefined && !/^08\d{8,12}$/.test(patch.phone.replace(/[\s-]/g, ""))) return { ok: false, message: "Format nomor 08xxxxxxxxxx" };
  if (patch.coverage && !patch.coverage.length) return { ok: false, message: "Pilih minimal satu kota" };
  if (patch.skills && !patch.skills.length) return { ok: false, message: "Pilih minimal satu layanan" };
  Object.assign(f, patch);
  asActor(flName(fid), () => audit("Freelancer", fid, "Ubah profil dari portal"));
  commit();
  return { ok: true, message: "Profil diperbarui" };
}


// ---------------- Website publik & halaman tracking pelanggan ----------------
const normPhone = (p: string) => p.replace(/[^\d]/g, "").replace(/^62/, "0");
const token = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (x) => "abcdefghjkmnpqrstuvwxyz23456789"[x % 31]).join("");
function nextBookingId() { let max = 7000; for (const b of getDB().bookings) { const n = Number(b.id.slice(3)); if (n > max) max = n; } return `BK-${max + 1}`; }

/** Membuat booking aktif dari reservasi yang sudah dibayar (dipakai checkout dan rekonsiliasi). */
function bookingFromReservation(r: Reservation, tags: string[] = [], note?: string): Booking {
  const db = getDB(), ix = getIndex();
  const loc = ix.loc.get(r.locationId)!;
  const pkg = ix.pkg.get(r.packageId)!;
  const pl = pkg.locations.find((x) => x.locationId === r.locationId)!;
  // Pelanggan lama dikenali dari nomor WhatsApp agar riwayat tidak terpecah.
  let cust = db.customers.find((c) => normPhone(c.phone) === normPhone(r.phone));
  if (!cust) { cust = { id: uid("cu"), name: r.customerName, phone: normPhone(r.phone), email: r.email ?? "", regionId: loc.regionId, tags: [], notes: "", createdAt: iso(now()) }; db.customers.push(cust); }
  else if (r.email && !cust.email) cust.email = r.email;
  const price = r.price ?? { base: pl.price, addOns: [], discount: 0, total: pl.price, dp: r.amount, dpPercent: db.settings.booking.dpPercent };
  const id = nextBookingId();
  const paidAt = r.paidAt ?? iso(now());
  const full = r.payFull || r.amount >= price.total;
  const b: Booking = {
    id, customerId: cust.id, packageId: r.packageId, locationId: r.locationId, eventId: r.eventId, bookedAt: paidAt, start: r.start, end: r.end, durationMin: (Date.parse(r.end) - Date.parse(r.start)) / MIN,
    price, status: "scheduled", exception: null, payment: full ? "paid" : "dp", finalDue: iso(Math.max(Date.parse(r.start) - db.settings.booking.finalDueDays * DAY, Math.min(Date.parse(r.start), Date.parse(paidAt) + 2 * HOUR))), // booking mendadak: pelunasan sebelum sesi editingDue: iso(Date.parse(r.end) + pkg.etaDays * DAY),
    priority: false, tags: [...tags, ...(r.source === "website" ? ["Website"] : [])], notes: note ? [{ id: uid("nt"), at: iso(now()), by: "Sistem", text: note }] : r.note ? [{ id: uid("nt"), at: iso(now()), by: "Pelanggan", text: r.note }] : [],
    reschedules: [], trackingToken: token(), trackingRevoked: false, customAddress: r.customAddress, rawFiles: 0, editedFiles: 0, version: 1,
  };
  db.bookings.push(b);
  db.transactions.push({ id: uid("TRX"), bookingId: id, kind: full ? "FULL" : "DP", method: r.method ?? "QRIS", amount: r.amount, at: paidAt, status: "success", gatewayRef: `sim_${r.id.toLowerCase()}`, proof: { status: "none" }, manual: false });
  db.invoices.push({ id: `INV-2026-${String(db.invoices.length + 1).padStart(5, "0")}`, bookingId: id, issuedAt: paidAt, dueAt: b.finalDue, sentVia: ["WhatsApp"] });
  const reg = ix.region.get(loc.regionId)!;
  db.folders.push({ bookingId: id, driveId: "", path: `Photography Business/${reg.province}/${reg.city}/${loc.name}/${r.start.slice(0, 4)}/${r.start.slice(5, 7)}/${r.start.slice(0, 10)}/${id} - ${cust.name}`, status: "pending", counts: { payment: 0, customer: 0, raw: 0, edited: 0 }, lastSync: iso(now()), shared: { customer: false, freelancerIds: [] } });
  if (r.price?.promoCode) { const p = db.promos.find((x) => x.code === r.price!.promoCode); if (p) p.used++; }
  r.bookingId = id;
  return b;
}

export function expireReservations() {
  const t = now(); let changed = false;
  getDB().reservations.forEach((r) => { if (r.status === "pending" && Date.parse(r.expiresAt) < t) { r.status = "expired"; changed = true; } });
  if (changed) commit();
}

export type BookingInput = { customAddress?: string; locationId: string; packageId: string; start: number; eventId?: string; addOnIds: string[]; promoCode?: string; payFull: boolean; name: string; phone: string; email?: string; note?: string; method: TxMethod };

/** Checkout: membuat reservasi sementara (slot dikunci selama batas waktu pembayaran). Belum masuk daftar booking aktif. */
export function createReservation(input: BookingInput): Result & { id?: string; payToken?: string } {
  expireReservations();
  const db = getDB(), ix = getIndex();
  const loc = ix.loc.get(input.locationId), pkg = ix.pkg.get(input.packageId);
  if (!loc || !pkg) return { ok: false, message: "Lokasi atau paket tidak ditemukan" };
  if (!input.name.trim()) return { ok: false, message: "Nama wajib diisi" };
  if (!/^0\d{9,13}$/.test(normPhone(input.phone))) return { ok: false, message: "Nomor WhatsApp tidak valid (contoh 081234567890)" };
  if (input.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.email)) return { ok: false, message: "Format email tidak valid" };
  const custom = loc.type === "Lokasi pelanggan";
  if (custom && (input.customAddress ?? "").trim().length < 8) return { ok: false, message: "Tulis alamat atau nama tempat sesi foto (minimal 8 karakter)" };
  const tz = ix.region.get(loc.regionId)!.tz;
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(input.start);
  // Validasi ulang slot & harga tepat sebelum mengunci (mencegah dobel pesan).
  const slot = slotsFor(db, ix, { locationId: loc.id, packageId: pkg.id, ymd, eventId: input.eventId }, now()).find((s) => s.start === input.start);
  if (!slot) return { ok: false, message: "Jadwal tidak tersedia" };
  if (!slot.ok) return { ok: false, message: `Jadwal ini baru saja tidak tersedia: ${slot.reason}. Silakan pilih jam lain.` };
  if (input.payFull && !db.settings.booking.allowFullPayment) return { ok: false, message: "Pembayaran lunas langsung tidak diaktifkan" };
  const q = quote(db, ix, { locationId: loc.id, packageId: pkg.id, addOnIds: input.addOnIds, promoCode: input.promoCode, payFull: input.payFull, eventId: input.eventId, ymd });
  if (input.promoCode && q.promoError) return { ok: false, message: q.promoError };
  const id = `RSV-${String(9100 + db.reservations.length).padStart(5, "0")}`;
  const t = now();
  db.reservations.unshift({ id, customerName: input.name.trim(), phone: normPhone(input.phone), email: input.email?.trim() || undefined, packageId: pkg.id, locationId: loc.id, eventId: input.eventId, start: iso(slot.start), end: iso(slot.end), createdAt: iso(t), expiresAt: iso(t + db.settings.booking.reservationMinutes * MIN), status: "pending", amount: q.payNow, addOnIds: input.addOnIds, price: q.snapshot, payFull: input.payFull, note: input.note?.trim() || undefined, method: input.method, source: "website", payToken: token(), customAddress: custom ? input.customAddress!.trim().slice(0, 300) : undefined });
  asActor("Website booking", () => audit("Reservasi", id, "Reservasi dibuat dari website", undefined, `${pkg.name} · ${loc.name} · ${input.payFull ? "lunas" : "DP"} Rp${q.payNow.toLocaleString("id-ID")}`));
  commit();
  return { ok: true, message: "Slot dikunci sementara", id, payToken: db.reservations[0]!.payToken };
}

export const reservationByPayToken = (tok: string) => getDB().reservations.find((r) => r.payToken === tok && r.source === "website");

/** Pelanggan membatalkan checkout sebelum membayar: slot langsung dilepas. */
export function cancelReservation(payTok: string): Result {
  const r = reservationByPayToken(payTok); if (!r) return { ok: false, message: "Reservasi tidak ditemukan" };
  if (r.status !== "pending") return { ok: false, message: "Reservasi sudah tidak aktif" };
  r.status = "expired"; r.expiresAt = iso(now());
  asActor("Website booking", () => audit("Reservasi", r.id, "Checkout dibatalkan pelanggan — slot dilepas"));
  commit();
  return { ok: true, message: "Checkout dibatalkan dan slot dilepas" };
}

/**
 * Simulasi webhook payment gateway untuk reservasi.
 * Sebelum batas waktu → booking aktif dibuat. Setelah kedaluwarsa → masuk antrean rekonsiliasi admin, TIDAK otomatis dikonfirmasi.
 */
export function payReservation(rsvId: string): Result & { token?: string; bookingId?: string; late?: boolean } {
  const db = getDB();
  const r = db.reservations.find((x) => x.id === rsvId);
  if (!r) return { ok: false, message: "Reservasi tidak ditemukan" };
  if (r.status === "paid" && r.bookingId) { const b = getIndex().booking.get(r.bookingId)!; return { ok: true, message: "Sudah dibayar", token: b.trackingToken, bookingId: b.id }; }
  const t = now();
  if (r.status === "late_payment") return { ok: false, message: "Pembayaran sedang direkonsiliasi admin", late: true };
  if (r.status === "expired" || Date.parse(r.expiresAt) < t) {
    r.status = "late_payment"; r.paidAt = iso(t);
    notifyAdminPublic("payment", "Pembayaran masuk setelah reservasi kedaluwarsa", `${r.id} · ${r.customerName}`, "/booking?tab=reservasi");
    asActor("Payment gateway (simulasi)", () => audit("Reservasi", r.id, "Pembayaran terlambat diterima — perlu rekonsiliasi", undefined, `Rp${r.amount.toLocaleString("id-ID")}`, "partial"));
    commit();
    return { ok: false, late: true, message: "Pembayaran diterima setelah batas waktu. Admin akan memeriksa ketersediaan slot dan menghubungi Anda (konfirmasi atau refund)." };
  }
  r.paidAt = iso(t);
  const b = bookingFromReservation(r);
  r.status = "paid";
  asActor("Payment gateway (simulasi)", () => audit("Booking", b.id, "Booking terkonfirmasi dari website", undefined, `${r.id} · ${b.payment === "paid" ? "lunas" : "DP"}`));
  commit();
  triggerAutomation("booking_confirmed", b, { type: "customer" });
  void retryFolder(b.id);
  if (getDB().settings.assignment.mode === "auto") { const chk = autoAssignCheck([b.id]); if (chk.valid.length) applyAutoAssign(chk.picks); }
  else notifyAdminPublic("booking", "Booking baru dari website", `${b.id} · ${r.customerName} — perlu ditugaskan`, `/booking?id=${b.id}`);
  commit();
  return { ok: true, message: "Pembayaran berhasil", token: b.trackingToken, bookingId: b.id };
}

function notifyAdminPublic(kind: "booking" | "payment" | "message" | "system", title: string, body: string, href: string) {
  getDB().notifications.unshift({ id: uid("nt"), at: iso(now()), kind, title, body, href, read: false });
}

export const bookingByToken = (tok: string) => getDB().bookings.find((b) => b.trackingToken === tok && !b.trackingRevoked);

/** Pelunasan lewat halaman tracking (QRIS/VA simulasi → langsung berhasil). */
export function customerPayRemaining(tok: string, method: TxMethod): Result {
  const b = bookingByToken(tok); if (!b) return { ok: false, message: "Link tidak berlaku" };
  const ix = getIndex(); const rest = outstanding(ix, b);
  if (rest <= 0) return { ok: false, message: "Tagihan sudah lunas" };
  if (b.exception) return { ok: false, message: "Booking tidak aktif" };
  getDB().transactions.push({ id: uid("TRX"), bookingId: b.id, kind: "FINAL", method, amount: rest, at: iso(now()), status: "success", gatewayRef: `sim_${Math.random().toString(36).slice(2, 10)}`, proof: { status: "none" }, manual: false });
  b.payment = "paid"; b.version++;
  asActor("Payment gateway (simulasi)", () => audit("Transaksi", b.id, "Pelunasan dari halaman tracking", undefined, `Rp${rest.toLocaleString("id-ID")} · ${method}`));
  getDB().earnings.filter((e) => e.bookingId === b.id && e.status === "pending").forEach((e) => { if (earningEligible(getDB(), getIndex(), b.id).ok) e.status = "eligible"; });
  commit();
  triggerAutomation("final_payment_success", b, { type: "customer" });
  return { ok: true, message: "Pelunasan berhasil. Terima kasih!" };
}

export function customerUploadProof(tok: string, amount: number, fileName: string): Result {
  const b = bookingByToken(tok); if (!b) return { ok: false, message: "Link tidak berlaku" };
  const rest = outstanding(getIndex(), b);
  if (rest <= 0) return { ok: false, message: "Tagihan sudah lunas" };
  if (!(amount > 0) || amount > rest) return { ok: false, message: `Nominal 1 – Rp${rest.toLocaleString("id-ID")}` };
  if ((getIndex().txByBooking.get(b.id) ?? []).some((t) => t.status === "processing")) return { ok: false, message: "Bukti sebelumnya masih diperiksa admin" };
  getDB().transactions.push({ id: uid("TRX"), bookingId: b.id, kind: "FINAL", method: "Transfer bank", amount, at: iso(now()), status: "processing", proof: { status: "uploaded", file: fileName || `bukti-${b.id}.jpg` }, manual: true });
  const f = getIndex().folder.get(b.id); if (f) f.counts.payment++;
  notifyAdminPublic("payment", "Bukti pelunasan perlu diverifikasi", `${b.id} · transfer bank Rp${amount.toLocaleString("id-ID")}`, "/keuangan/verifikasi");
  asActor("Pelanggan (halaman tracking)", () => audit("Transaksi", b.id, "Pelanggan mengunggah bukti transfer", undefined, `Rp${amount.toLocaleString("id-ID")}`));
  commit();
  return { ok: true, message: "Bukti terkirim. Admin akan memverifikasi, biasanya kurang dari 1×24 jam." };
}

export function customerUploadFiles(tok: string, count: number): Result {
  const b = bookingByToken(tok); if (!b) return { ok: false, message: "Link tidak berlaku" };
  const f = getIndex().folder.get(b.id); if (!f || f.status === "failed") return { ok: false, message: "Folder sedang disiapkan, coba lagi nanti" };
  if (!(count > 0)) return { ok: false, message: "Pilih file terlebih dulu" };
  f.counts.customer += count; f.lastSync = iso(now());
  asActor("Pelanggan (halaman tracking)", () => audit("Folder", b.id, `Pelanggan mengunggah ${count} file referensi`));
  commit();
  return { ok: true, message: `${count} file terunggah ke folder Anda` };
}

/** Pesan / permintaan dari halaman tracking masuk ke Customer Inbox (bukan langsung mengubah data). */
export function customerMessage(tok: string, text: string, kind: "message" | "reschedule" = "message"): Result {
  const b = bookingByToken(tok); if (!b) return { ok: false, message: "Link tidak berlaku" };
  if (!text.trim()) return { ok: false, message: "Tulis pesan terlebih dulu" };
  const db = getDB();
  let c = db.conversations.find((x) => x.customerId === b.customerId);
  const body = kind === "reschedule" ? `[Permintaan ubah jadwal ${b.id}] ${text.trim()}` : text.trim();
  if (!c) { c = { id: uid("CV"), customerId: b.customerId, bookingIds: [b.id], status: "unread", lastAt: iso(now()), internalNotes: [], messages: [] }; db.conversations.unshift(c); }
  c.messages.push({ id: uid("m"), from: "customer", text: body, at: iso(now()) }); c.status = "unread"; c.lastAt = iso(now());
  if (!c.bookingIds.includes(b.id)) c.bookingIds.push(b.id);
  if (kind === "reschedule") notifyAdminPublic("booking", "Pelanggan mengajukan perubahan jadwal", `${b.id} · ${getIndex().customer.get(b.customerId)!.name}`, `/inbox?id=${c.id}`);
  commit();
  return { ok: true, message: kind === "reschedule" ? "Permintaan terkirim. Admin akan mengonfirmasi jadwal baru lewat WhatsApp." : "Pesan terkirim ke tim kami" };
}

export function submitReview(tok: string, rating: number, text: string): Result {
  const b = bookingByToken(tok); if (!b) return { ok: false, message: "Link tidak berlaku" };
  if (b.status !== "delivered") return { ok: false, message: "Ulasan bisa diberikan setelah foto diterima" };
  if (rating < 1 || rating > 5) return { ok: false, message: "Pilih 1–5 bintang" };
  const db = getDB(); db.reviews ??= [];
  if (db.reviews.some((r) => r.bookingId === b.id)) return { ok: false, message: "Anda sudah memberi ulasan untuk booking ini" };
  db.reviews.unshift({ id: uid("RV"), bookingId: b.id, customerId: b.customerId, rating, text: text.trim(), at: iso(now()), status: "pending" });
  notifyAdminPublic("system", "Ulasan baru menunggu persetujuan", `${b.id} · ${rating}★`, "/katalog/website?tab=ulasan");
  commit();
  return { ok: true, message: "Terima kasih atas ulasannya!" };
}

export function moderateReview(id: string, status: "approved" | "hidden", reply?: string): Result {
  const r = (getDB().reviews ?? []).find((x) => x.id === id); if (!r) return { ok: false, message: "Tidak ditemukan" };
  r.status = status; if (reply !== undefined) r.reply = reply.trim() || undefined;
  audit("Ulasan", id, status === "approved" ? "Tampilkan ulasan di website" : "Sembunyikan ulasan");
  commit();
  return { ok: true, message: status === "approved" ? "Ulasan tampil di website" : "Ulasan disembunyikan" };
}

/** "Cek pesanan saya": link dikirim ulang ke WhatsApp terdaftar — tidak ditampilkan di layar. */
export function resendTrackingLinks(phone: string): Result & { count?: number } {
  const p = normPhone(phone);
  if (!/^0\d{9,13}$/.test(p)) return { ok: false, message: "Nomor WhatsApp tidak valid" };
  const db = getDB();
  const custIds = db.customers.filter((c) => normPhone(c.phone) === p).map((c) => c.id);
  const list = db.bookings.filter((b) => custIds.includes(b.customerId) && !b.exception && !b.trackingRevoked && (b.status !== "delivered" || Date.parse(b.end) > now() - 60 * DAY));
  // Jawaban sama walau nomor tidak terdaftar, agar tidak bisa dipakai menebak data orang lain.
  list.forEach((b) => {
    const c = getIndex().customer.get(b.customerId)!;
    const m: MessageLog = { id: uid("WA"), bookingId: b.id, recipient: "customer", recipientId: c.id, name: c.name, phone: c.phone, event: "Kirim ulang link tracking", at: iso(now()), status: "queued", attempts: 1, idempotencyKey: `${b.id}:resend-tracking:${Math.floor(now() / 600_000)}`, body: `Halo ${c.name}, ini link untuk memantau booking ${b.id}: https://${db.settings.business.domain}/t/${b.trackingToken}` };
    if (db.messages.some((x) => x.idempotencyKey === m.idempotencyKey)) return;
    db.messages.unshift(m); void deliver(m.id);
  });
  commit();
  return { ok: true, message: "Jika nomor terdaftar, link pesanan sudah kami kirim ke WhatsApp tersebut.", count: list.length };
}
