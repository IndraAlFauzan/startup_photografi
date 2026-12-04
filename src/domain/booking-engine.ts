/**
 * Mesin booking publik (aturan murni): paket per lokasi, slot tersedia, dan kalkulasi harga + promo.
 * Di produksi fungsi ini dijalankan di server; frontend hanya menampilkan hasilnya.
 */
import type { DB, Location, Package, PriceSnapshot, Promo, Region, ServiceType } from "./types";
import type { Index } from "./rules";

const MIN = 60_000, HOUR = 3_600_000;
const OFFSET: Record<string, number> = { "Asia/Jakarta": 7, "Asia/Makassar": 8, "Asia/Jayapura": 9 };
export const localToUtc = (ymd: string, hh: number, mm: number, tz: string) => { const [y, m, d] = ymd.split("-").map(Number) as [number, number, number]; return Date.UTC(y, m - 1, d, hh - OFFSET[tz]!, mm); };
export const ymdLocal = (ms: number, tz: string) => new Date(ms + OFFSET[tz]! * HOUR).toISOString().slice(0, 10);
export const hmLocal = (ms: number, tz: string) => new Date(ms + OFFSET[tz]! * HOUR).toISOString().slice(11, 16).replace(":", ".");

export type Offer = { pkg: Package; price: number; durationMin: number };

/** Paket yang dijual di lokasi (dan event bila dipilih). */
export function offersAt(db: DB, ix: Index, locationId: string, eventId?: string, service?: ServiceType): Offer[] {
  const ev = eventId ? ix.event.get(eventId) : undefined;
  return db.packages
    .filter((p) => p.active && (!service || p.service === service) && (ev ? ev.packageIds.includes(p.id) : !p.eventId))
    .map((p) => { const pl = p.locations.find((l) => l.locationId === locationId && l.active); return pl ? { pkg: p, price: pl.price, durationMin: pl.durationMin ?? p.durationMin } : null; })
    .filter((x): x is Offer => !!x)
    .sort((a, b) => a.price - b.price);
}

/** Harga "mulai dari" untuk layanan (opsional per kota). */
export function startingPrice(db: DB, ix: Index, service: ServiceType, regionId?: string) {
  let min = Infinity;
  for (const p of db.packages) {
    if (!p.active || p.service !== service || p.eventId) continue;
    for (const l of p.locations) { if (!l.active) continue; const loc = ix.loc.get(l.locationId); if (!loc?.active || (regionId && loc.regionId !== regionId)) continue; if (!ix.region.get(loc.regionId)!.active) continue; min = Math.min(min, l.price); }
  }
  return Number.isFinite(min) ? min : null;
}

const DAY_MS = 86_400_000;
export type Slot = { start: number; end: number; label: string; ok: boolean; reason?: string; left: number };

/**
 * Slot untuk satu lokasi + paket pada satu tanggal lokal. Memperhitungkan jam layanan lokasi,
 * kapasitas paralel (booking aktif + reservasi yang belum kedaluwarsa), ketersediaan fotografer,
 * kapasitas harian event, dan batas minimal pemesanan (3 jam dari sekarang).
 */
export function slotsFor(db: DB, ix: Index, input: { locationId: string; packageId: string; ymd: string; eventId?: string }, now: number, stepMin = 30): Slot[] {
  const loc = ix.loc.get(input.locationId)!;
  const tz = ix.region.get(loc.regionId)!.tz;
  const pkg = ix.pkg.get(input.packageId)!;
  const pl = pkg.locations.find((l) => l.locationId === loc.id);
  if (!pl) return [];
  const dur = (pl.durationMin ?? pkg.durationMin) * MIN;
  const busy = [
    ...db.bookings.filter((b) => b.locationId === loc.id && !b.exception).map((b) => [Date.parse(b.start), Date.parse(b.end)] as const),
    ...db.reservations.filter((r) => r.locationId === loc.id && r.status === "pending" && Date.parse(r.expiresAt) > now).map((r) => [Date.parse(r.start), Date.parse(r.end)] as const),
  ];
  const ev = input.eventId ? ix.event.get(input.eventId) : undefined;
  if (ev && (input.ymd < ev.start || input.ymd > ev.end)) return [];
  const evCount = ev ? db.bookings.filter((b) => b.eventId === ev.id && !b.exception && ymdLocal(Date.parse(b.start), tz) === input.ymd).length : 0;
  // Fotografer yang memenuhi syarat di tanggal ini + jadwal mereka (±1 hari) beserta jeda perjalanan.
  const dayStart = localToUtc(input.ymd, 0, 0, tz), dayEnd = dayStart + 24 * HOUR;
  const dow = new Date(dayStart + 12 * HOUR).getUTCDay();
  const st = db.settings;
  const crew = db.freelancers.filter((f) => f.active && (!st.assignment.respectCoverage || f.coverage.includes(loc.regionId)) && f.skills.includes(pkg.service) && !f.offDays.includes(dow) && !f.blockedDates?.includes(input.ymd)).map((f) => {
    const busy: [number, number, number][] = []; let sameDay = 0;
    for (const a of ix.assignmentsByFreelancer.get(f.id) ?? []) {
      if (a.role !== "photographer" || (a.status !== "accepted" && a.status !== "offered")) continue;
      const ob = ix.booking.get(a.bookingId); if (!ob || ob.exception) continue;
      const os = Date.parse(ob.start), oe = Date.parse(ob.end);
      if (oe < dayStart - DAY_MS || os > dayEnd + DAY_MS) continue;
      const oloc = ix.loc.get(ob.locationId)!;
      const buf = (ob.locationId === loc.id ? st.booking.minGapMin : oloc.regionId === loc.regionId ? st.assignment.travelBufferSameCityMin : st.assignment.travelBufferOtherCityMin) * MIN;
      busy.push([os, oe, buf]);
      if (a.status === "accepted" && os >= dayStart && os < dayEnd) sameDay++;
    }
    return { busy, sameDay, max: f.maxSessionsPerDay };
  });
  const pendingRegion = db.reservations.filter((r) => r.status === "pending" && Date.parse(r.expiresAt) > now && ix.loc.get(r.locationId)!.regionId === loc.regionId).map((r) => [Date.parse(r.start), Date.parse(r.end)] as const);
  const out: Slot[] = [];
  const first = localToUtc(input.ymd, loc.openHour, 0, tz), close = localToUtc(input.ymd, loc.closeHour, 0, tz);
  for (let s = first; s + dur <= close; s += stepMin * MIN) {
    const e = s + dur;
    const used = busy.filter(([a, b]) => s < b && a < e).length;
    const left = loc.capacityPerSlot - used;
    let reason: string | undefined;
    if (s < now + 3 * HOUR) reason = "Sudah lewat";
    else if (ev && evCount >= ev.capacityPerDay) reason = "Kuota event hari ini penuh";
    else if (left <= 0) reason = "Penuh";
    else {
      // ketersediaan fotografer dihitung dari daftar yang sudah disaring sekali per tanggal (jauh lebih cepat dari recommend per slot)
      const free = crew.filter((c) => c.busy.every(([a, b, buf]) => !(s < b + buf && a < e + buf)) && c.sameDay < c.max).length;
      const pendingSame = pendingRegion.filter(([a, b]) => a < e && s < b).length;
      if (free - pendingSame <= 0) reason = "Fotografer penuh";
    }
    out.push({ start: s, end: e, label: hmLocal(s, tz), ok: !reason, reason, left: Math.max(0, left) });
  }
  return out;
}

export type Quote = { snapshot: PriceSnapshot; promo?: Promo; promoError?: string; payNow: number };

/** Hitung harga + validasi promo (di produksi wajib divalidasi ulang di server). */
export function quote(db: DB, ix: Index, input: { locationId: string; packageId: string; addOnIds: string[]; promoCode?: string; payFull: boolean; eventId?: string; ymd?: string }): Quote {
  const pkg = ix.pkg.get(input.packageId)!;
  const base = pkg.locations.find((l) => l.locationId === input.locationId)!.price;
  const addOns = input.addOnIds.map((id) => db.addOns.find((a) => a.id === id)!).filter((a) => a && a.active && a.packageIds.includes(pkg.id) && (!a.locationIds.length || a.locationIds.includes(input.locationId)));
  const sub = base + addOns.reduce((s, a) => s + a.price, 0);
  let discount = 0, promo: Promo | undefined, promoError: string | undefined;
  const code = input.promoCode?.trim().toUpperCase();
  if (code) {
    const p = db.promos.find((x) => x.code === code);
    const day = input.ymd ?? new Date().toISOString().slice(0, 10);
    if (!p || !p.active) promoError = "Kode promo tidak ditemukan atau tidak aktif";
    else if (day < p.start || day > p.end) promoError = "Promo tidak berlaku pada tanggal ini";
    else if (p.used >= p.limit) promoError = "Kuota promo sudah habis";
    else if (sub < p.minTotal) promoError = `Minimal transaksi Rp${p.minTotal.toLocaleString("id-ID")}`;
    else if (p.packageIds.length && !p.packageIds.includes(pkg.id)) promoError = "Promo tidak berlaku untuk paket ini";
    else if (p.locationIds.length && !p.locationIds.includes(input.locationId)) promoError = "Promo tidak berlaku di lokasi ini";
    else if (p.eventId && p.eventId !== input.eventId) promoError = "Promo khusus event tertentu";
    else { promo = p; discount = p.type === "percent" ? Math.round((sub * p.value) / 100 / 1000) * 1000 : Math.min(p.value, sub); }
  }
  const total = sub - discount;
  const dpPercent = db.settings.booking.dpPercent;
  const dp = Math.round((total * dpPercent) / 100 / 1000) * 1000;
  return { snapshot: { base, addOns: addOns.map((a) => ({ id: a.id, name: a.name, price: a.price })), discount, promoCode: promo?.code, total, dp, dpPercent }, promo, promoError, payNow: input.payFull ? total : dp };
}

export const regionsWithService = (db: DB, ix: Index) => {
  const ok = new Set<string>();
  db.packages.forEach((p) => p.active && p.locations.forEach((l) => { const loc = ix.loc.get(l.locationId); if (l.active && loc?.active) ok.add(loc.regionId); }));
  return db.regions.filter((r) => r.active && ok.has(r.id));
};
export const ISLAND: Record<string, string> = { "DKI Jakarta": "Jawa", "Jawa Barat": "Jawa", Banten: "Jawa", "Jawa Tengah": "Jawa", "DI Yogyakarta": "Jawa", "Jawa Timur": "Jawa", "Sumatera Utara": "Sumatera", "Sumatera Barat": "Sumatera", Bali: "Bali & Nusa Tenggara", "Nusa Tenggara Barat": "Bali & Nusa Tenggara", "Sulawesi Selatan": "Sulawesi", "Kalimantan Timur": "Kalimantan", Papua: "Papua & Maluku", Maluku: "Papua & Maluku" };
export type { Location, Region };

/** Lokasi "pilihan pelanggan" untuk sebuah kota (alamat diketik pelanggan). */
export const customLocation = (db: DB, regionId: string) => db.locations.find((l) => l.type === "Lokasi pelanggan" && l.regionId === regionId && l.active);
export const isCustomLoc = (l?: { type: string }) => l?.type === "Lokasi pelanggan";

/** Harga paket di kota tertentu (lokasi pilihan pelanggan), atau termurah di semua kota aktif. */
export function packagePrice(db: DB, ix: Index, pkg: Package, regionId?: string) {
  let min = Infinity;
  for (const l of pkg.locations) { if (!l.active) continue; const loc = ix.loc.get(l.locationId); if (!loc?.active || loc.type !== "Lokasi pelanggan" || !ix.region.get(loc.regionId)!.active) continue; if (regionId && loc.regionId !== regionId) continue; min = Math.min(min, l.price); }
  return Number.isFinite(min) ? min : null;
}

/** Promo yang sedang berlaku untuk paket & nominal tertentu; dipilih yang paling hemat. */
export function bestPromo(db: DB, pkg: Package, amount: number, day: string, locationId?: string, eventId?: string): { promo: Promo; discount: number } | null {
  let best: { promo: Promo; discount: number } | null = null;
  for (const p of db.promos) {
    if (!p.active || day < p.start || day > p.end || p.used >= p.limit || amount < p.minTotal) continue;
    if (p.packageIds.length && !p.packageIds.includes(pkg.id)) continue;
    if (p.locationIds.length && (!locationId || !p.locationIds.includes(locationId))) continue;
    if (p.eventId && p.eventId !== eventId) continue;
    const discount = p.type === "percent" ? Math.round((amount * p.value) / 100 / 1000) * 1000 : Math.min(p.value, amount);
    if (!best || discount > best.discount) best = { promo: p, discount };
  }
  return best;
}
/** Promo publik yang sedang aktif (untuk banner & kartu promo). */
export const activePromos = (db: DB, day: string) => db.promos.filter((p) => p.active && p.start <= day && p.end >= day && p.used < p.limit && !p.locationIds.length);
