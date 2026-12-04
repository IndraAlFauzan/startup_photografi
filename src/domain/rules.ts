/**
 * Aturan bisnis murni (tanpa UI). Dipakai oleh tabel, drawer, bulk action dan adapter.
 * Semua fungsi menerima DB + indeks agar hasilnya konsisten di semua halaman.
 */
import type { Assignment, Booking, DB, Freelancer, Location, Region, WorkStatus } from "./types";

export const MIN = 60_000;
export const HOUR = 3_600_000;
export const DAY = 86_400_000;

export type Index = {
  customer: Map<string, DB["customers"][number]>;
  pkg: Map<string, DB["packages"][number]>;
  loc: Map<string, Location>;
  region: Map<string, Region>;
  event: Map<string, DB["events"][number]>;
  fl: Map<string, Freelancer>;
  booking: Map<string, Booking>;
  folder: Map<string, DB["folders"][number]>;
  assignmentsByBooking: Map<string, Assignment[]>;
  assignmentsByFreelancer: Map<string, Assignment[]>;
  txByBooking: Map<string, DB["transactions"][number][]>;
  bookingsByCustomer: Map<string, Booking[]>;
  invoiceByBooking: Map<string, DB["invoices"][number]>;
};

export function buildIndex(db: DB): Index {
  const group = <T,>(arr: T[], key: (t: T) => string) => {
    const m = new Map<string, T[]>();
    for (const x of arr) { const k = key(x); const l = m.get(k); if (l) l.push(x); else m.set(k, [x]); }
    return m;
  };
  return {
    customer: new Map(db.customers.map((x) => [x.id, x])),
    pkg: new Map(db.packages.map((x) => [x.id, x])),
    loc: new Map(db.locations.map((x) => [x.id, x])),
    region: new Map(db.regions.map((x) => [x.id, x])),
    event: new Map(db.events.map((x) => [x.id, x])),
    fl: new Map(db.freelancers.map((x) => [x.id, x])),
    booking: new Map(db.bookings.map((x) => [x.id, x])),
    folder: new Map(db.folders.map((x) => [x.bookingId, x])),
    assignmentsByBooking: group(db.assignments, (a) => a.bookingId),
    assignmentsByFreelancer: group(db.assignments, (a) => a.freelancerId),
    txByBooking: group(db.transactions, (t) => t.bookingId),
    bookingsByCustomer: group(db.bookings, (b) => b.customerId),
    invoiceByBooking: new Map(db.invoices.map((x) => [x.bookingId, x])),
  };
}

export const WORK_FLOW: WorkStatus[] = ["scheduled", "in_session", "session_done", "editing_queue", "editing", "editing_done", "delivered"];
export const WORK_LABEL: Record<WorkStatus, string> = {
  scheduled: "Terjadwal", in_session: "Sesi berlangsung", session_done: "Sesi selesai", editing_queue: "Antrean editing",
  editing: "Dalam editing", editing_done: "Editing selesai", delivered: "Foto dikirim",
};

// ---------- Penugasan ----------
export const photographers = (ix: Index, bookingId: string) =>
  (ix.assignmentsByBooking.get(bookingId) ?? []).filter((a) => a.role === "photographer" && a.status !== "cancelled");
export const acceptedPhotographer = (ix: Index, bookingId: string) =>
  photographers(ix, bookingId).find((a) => a.status === "accepted");
/** Editor = editor pengganti bila ada, selain itu fotografer (editor default). */
export function editorOf(ix: Index, bookingId: string): Assignment | undefined {
  const list = ix.assignmentsByBooking.get(bookingId) ?? [];
  return list.find((a) => a.role === "editor" && a.status === "accepted") ?? list.find((a) => a.role === "photographer" && a.status === "accepted");
}
export const isActive = (b: Booking) => !b.exception;

// ---------- Pembayaran ----------
export function paidAmount(ix: Index, bookingId: string) {
  return (ix.txByBooking.get(bookingId) ?? []).filter((t) => t.status === "success" || t.status === "refunded").reduce((s, t) => s + t.amount, 0);
}
export const outstanding = (ix: Index, b: Booking) => Math.max(0, b.price.total - paidAmount(ix, b.id));
export const pendingProof = (ix: Index, bookingId: string) =>
  (ix.txByBooking.get(bookingId) ?? []).find((t) => t.status === "processing" && t.proof.status === "uploaded");

// ---------- Transisi status pekerjaan ----------
export type Check = { ok: true } | { ok: false; reason: string };

export function canTransition(db: DB, ix: Index, b: Booking, to: WorkStatus, now: number): Check {
  if (b.exception) return { ok: false, reason: b.exception === "cancelled" ? "Booking dibatalkan" : "Pelanggan tidak hadir" };
  if (b.status === to) return { ok: false, reason: "Status sudah sama" };
  const from = WORK_FLOW.indexOf(b.status);
  const target = WORK_FLOW.indexOf(to);
  const ended = Date.parse(b.end) <= now;
  const started = Date.parse(b.start) - 30 * MIN <= now;
  const folder = ix.folder.get(b.id);
  if (target < from) {
    if (b.status === "delivered") return { ok: false, reason: "Foto sudah dikirim ke pelanggan" };
    if (ended && target <= 1) return { ok: false, reason: "Sesi sudah lewat; tidak bisa kembali ke sebelum sesi selesai" };
    return { ok: true };
  }
  switch (to) {
    case "in_session":
      if (!started) return { ok: false, reason: "Belum waktunya sesi (paling cepat 30 menit sebelum mulai)" };
      if (!acceptedPhotographer(ix, b.id)) return { ok: false, reason: "Belum ada fotografer yang menerima penugasan" };
      if (db.settings.payment.deliveryRequiresPaid && b.payment !== "paid" && outstanding(ix, b) > 0 && !pendingProof(ix, b.id)) return { ok: false, reason: "Pelunasan belum diterima" };
      return { ok: true };
    case "session_done":
      if (b.status !== "in_session" && !ended) return { ok: false, reason: "Sesi belum berlangsung" };
      if (!acceptedPhotographer(ix, b.id)) return { ok: false, reason: "Tidak ada fotografer tercatat" };
      return { ok: true };
    case "editing_queue":
      if (from < 2 && !ended) return { ok: false, reason: "Sesi belum selesai" };
      if (b.rawFiles <= 0) return { ok: false, reason: "Foto mentah belum tersedia" };
      return { ok: true };
    case "editing":
      if (from < 2 && !ended) return { ok: false, reason: "Sesi belum selesai" };
      if (b.rawFiles <= 0) return { ok: false, reason: "Foto mentah belum tersedia" };
      if (!editorOf(ix, b.id)) return { ok: false, reason: "Belum ada penanggung jawab editing" };
      return { ok: true };
    case "editing_done":
      if (from < 4) return { ok: false, reason: "Editing belum dimulai" };
      if (b.editedFiles <= 0) return { ok: false, reason: "Hasil editing belum tersedia" };
      return { ok: true };
    case "delivered":
      if (b.editedFiles <= 0) return { ok: false, reason: "Hasil editing belum tersedia" };
      if (from < 5) return { ok: false, reason: "Editing belum selesai" };
      if (!folder || folder.status === "failed") return { ok: false, reason: "Folder Drive belum siap" };
      if (folder.status === "permission") return { ok: false, reason: "Hak akses pelanggan ke folder belum valid" };
      if (db.settings.payment.deliveryRequiresPaid && b.payment !== "paid") return { ok: false, reason: "Pelanggan belum lunas (kebijakan tenant)" };
      return { ok: true };
    default:
      return { ok: false, reason: "Status tidak dikenal" };
  }
}

// ---------- Konflik jadwal & ketersediaan ----------
export type Conflict = { bookingId: string; kind: "overlap" | "travel"; detail: string };

export function freelancerConflicts(db: DB, ix: Index, freelancerId: string, start: number, end: number, locationId: string, excludeBookingId?: string): Conflict[] {
  const loc = ix.loc.get(locationId)!;
  const out: Conflict[] = [];
  for (const a of ix.assignmentsByFreelancer.get(freelancerId) ?? []) {
    if (a.role !== "photographer" || (a.status !== "accepted" && a.status !== "offered") || a.bookingId === excludeBookingId) continue;
    const ob = ix.booking.get(a.bookingId);
    if (!ob || ob.exception) continue;
    const os = Date.parse(ob.start), oe = Date.parse(ob.end);
    const oloc = ix.loc.get(ob.locationId)!;
    const sameCity = oloc.regionId === loc.regionId;
    const buffer = (ob.locationId === locationId ? db.settings.booking.minGapMin : sameCity ? db.settings.assignment.travelBufferSameCityMin : db.settings.assignment.travelBufferOtherCityMin) * MIN;
    if (start < oe && os < end) out.push({ bookingId: ob.id, kind: "overlap", detail: `Bertabrakan dengan ${ob.id} (${oloc.name})` });
    else if (start < oe + buffer && os < end + buffer) out.push({ bookingId: ob.id, kind: "travel", detail: `Jeda ke ${ob.id} di ${oloc.name} kurang dari ${buffer / MIN} menit` });
  }
  return out;
}

export function bookingConflicts(db: DB, ix: Index, b: Booking): Conflict[] {
  const out: Conflict[] = [];
  for (const a of photographers(ix, b.id)) {
    if (a.status === "declined") continue;
    out.push(...freelancerConflicts(db, ix, a.freelancerId, Date.parse(b.start), Date.parse(b.end), b.locationId, b.id));
  }
  return out;
}

/** Sesi paralel di lokasi yang sama tidak boleh melebihi kapasitas lokasi. */
export function locationLoad(db: DB, ix: Index, locationId: string, start: number, end: number, excludeBookingId?: string) {
  let n = 0;
  for (const b of db.bookings) {
    if (b.locationId !== locationId || b.exception || b.id === excludeBookingId) continue;
    if (Date.parse(b.start) < end && start < Date.parse(b.end)) n++;
  }
  return { used: n, capacity: ix.loc.get(locationId)!.capacityPerSlot };
}

export type Candidate = {
  f: Freelancer; available: boolean; reason?: string; conflicts: Conflict[]; sessionsThatDay: number; editingLoad: number; score: number; distance: "Kota sama" | "Provinsi sama" | "Luar wilayah";
};

const localDay = (ms: number, tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);

export function editingLoad(db: DB, ix: Index, freelancerId: string) {
  let n = 0;
  for (const a of ix.assignmentsByFreelancer.get(freelancerId) ?? []) {
    if (a.status !== "accepted") continue;
    const b = ix.booking.get(a.bookingId);
    if (!b || b.exception) continue;
    if ((b.status === "editing" || b.status === "editing_queue") && editorOf(ix, b.id)?.freelancerId === freelancerId) n++;
  }
  return n;
}

export function recommend(db: DB, ix: Index, b: Booking, role: "photographer" | "editor" = "photographer"): Candidate[] {
  const loc = ix.loc.get(b.locationId)!;
  const region = ix.region.get(loc.regionId)!;
  const pkg = ix.pkg.get(b.packageId)!;
  const s = Date.parse(b.start), e = Date.parse(b.end);
  const day = localDay(s, region.tz);
  const dow = new Date(s).getUTCDay();
  return db.freelancers
    .map<Candidate>((f) => {
      const fr = ix.region.get(f.regionId)!;
      const distance = f.regionId === loc.regionId ? "Kota sama" : fr.province === region.province ? "Provinsi sama" : "Luar wilayah";
      const sessionsThatDay = (ix.assignmentsByFreelancer.get(f.id) ?? []).filter((a) => a.status === "accepted" && a.role === "photographer" && (() => { const ob = ix.booking.get(a.bookingId); return ob && !ob.exception && localDay(Date.parse(ob.start), region.tz) === day; })()).length;
      const eLoad = editingLoad(db, ix, f.id);
      const conflicts = role === "photographer" ? freelancerConflicts(db, ix, f.id, s, e, b.locationId, b.id) : [];
      let reason: string | undefined;
      if (!f.active) reason = "Nonaktif";
      else if (role === "editor" && !f.canEdit) reason = "Tidak menerima pekerjaan editing";
      else if (role === "editor" && eLoad >= f.maxEditing) reason = `Kapasitas editing penuh (${eLoad}/${f.maxEditing})`;
      else if (role === "photographer" && db.settings.assignment.respectCoverage && !f.coverage.includes(loc.regionId)) reason = `Di luar wilayah layanan (${fr.city})`;
      else if (role === "photographer" && !f.skills.includes(pkg.service)) reason = `Tidak melayani ${pkg.service}`;
      else if (role === "photographer" && f.offDays.includes(dow)) reason = "Hari libur rutin freelancer";
      else if (role === "photographer" && f.blockedDates?.includes(day)) reason = "Tanggal diblokir freelancer (tidak tersedia)";
      else if (conflicts.some((c) => c.kind === "overlap")) reason = conflicts.find((c) => c.kind === "overlap")!.detail;
      else if (conflicts.length) reason = conflicts[0]!.detail;
      else if (role === "photographer" && sessionsThatDay >= f.maxSessionsPerDay) reason = `Kapasitas harian penuh (${sessionsThatDay}/${f.maxSessionsPerDay})`;
      const available = !reason;
      const score = (available ? 1000 : 0) + (distance === "Kota sama" ? 120 : distance === "Provinsi sama" ? 60 : 0) + f.onTimeRate * 100 - sessionsThatDay * 15 - eLoad * 10;
      return { f, available, reason, conflicts, sessionsThatDay, editingLoad: eLoad, score, distance };
    })
    .filter((c) => c.distance !== "Luar wilayah" || c.available || c.f.coverage.includes(loc.regionId))
    .sort((a, b2) => b2.score - a.score);
}

// ---------- Kelayakan honor ----------
export function earningEligible(db: DB, ix: Index, bookingId: string): Check {
  const b = ix.booking.get(bookingId);
  if (!b) return { ok: false, reason: "Booking tidak ditemukan" };
  if (b.exception === "cancelled") return { ok: false, reason: "Booking dibatalkan" };
  if (db.settings.payment.earningRequiresDelivered && b.status !== "delivered") return { ok: false, reason: "Foto belum dikirim ke pelanggan" };
  if (db.settings.payment.earningRequiresPaid && b.payment !== "paid") return { ok: false, reason: "Pelanggan belum lunas" };
  return { ok: true };
}

// ---------- Reschedule ----------
export function validateReschedule(db: DB, ix: Index, b: Booking, newStart: number): { ok: boolean; problems: string[]; end: number } {
  const loc = ix.loc.get(b.locationId)!;
  const region = ix.region.get(loc.regionId)!;
  const end = newStart + b.durationMin * MIN;
  const problems: string[] = [];
  const hourLocal = Number(new Intl.DateTimeFormat("en-GB", { timeZone: region.tz, hour: "2-digit", hourCycle: "h23" }).format(newStart));
  const endHourLocal = Number(new Intl.DateTimeFormat("en-GB", { timeZone: region.tz, hour: "2-digit", hourCycle: "h23" }).format(end - 1));
  if (hourLocal < loc.openHour || endHourLocal >= loc.closeHour) problems.push(`Di luar jam layanan lokasi (${loc.openHour}.00–${loc.closeHour}.00)`);
  const load = locationLoad(db, ix, b.locationId, newStart, end, b.id);
  if (load.used >= load.capacity) problems.push(`Kapasitas lokasi penuh (${load.used}/${load.capacity} sesi paralel)`);
  for (const a of photographers(ix, b.id)) {
    if (a.status === "declined") continue;
    const c = freelancerConflicts(db, ix, a.freelancerId, newStart, end, b.locationId, b.id);
    if (c.length) problems.push(`${ix.fl.get(a.freelancerId)!.name}: ${c[0]!.detail}`);
  }
  return { ok: problems.length === 0, problems, end };
}

// ---------- Format waktu lokal ----------
export function fmtLocal(iso: string | number, tz: string, opts: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("id-ID", { timeZone: tz, ...opts }).format(typeof iso === "number" ? iso : Date.parse(iso));
}
