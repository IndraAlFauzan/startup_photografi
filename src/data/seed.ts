/**
 * Seed data deterministik (PRNG ber-seed): hasil selalu sama di setiap muat ulang.
 * Skala realistis: ±1.250 booking, ±220 freelancer, 18 kota di 3 zona waktu.
 * Kondisi tidak sempurna sengaja disertakan: sesi tanpa fotografer, konflik jadwal, folder gagal,
 * pesan WhatsApp gagal, bukti bayar menunggu verifikasi, pembayaran setelah reservasi kedaluwarsa, dll.
 */
import type {
  AddOn, Assignment, AuditLog, AutomationRule, Booking, Conversation, Customer, DB, Earning, Expense, Folder, Freelancer,
  Integration, Invoice, Location, LocationType, MessageLog, Package, PayoutBatch, PhotoEvent, PortfolioCollection, Promo, Region,
  Reservation, ServiceType, Settings, Transaction, TZ, AppNotification, TenantUser, WorkStatus,
} from "@/domain/types";

export const NOW = new Date("2026-12-03T04:20:00Z"); // Kamis 3 Des 2026, 11.20 WIB
const DAY = 86_400_000;
const MIN = 60_000;
const HOUR_ = 3_600_000;

function mulberry32(a: number) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261203);
const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)]!;
const int = (min: number, max: number) => Math.floor(rnd() * (max - min + 1)) + min;
const chance = (p: number) => rnd() < p;
const pad = (n: number, w = 4) => String(n).padStart(w, "0");
const iso = (ms: number) => new Date(ms).toISOString();
const hex = (n: number) => Array.from({ length: n }, () => "abcdefghjkmnpqrstuvwxyz23456789"[int(0, 30)]).join("");

/** UTC ms untuk tanggal lokal (y-m-d hh:mm) di zona tertentu. */
const OFFSET: Record<TZ, number> = { "Asia/Jakarta": 7, "Asia/Makassar": 8, "Asia/Jayapura": 9 };
export function localToUtc(dateYmd: string, hh: number, mm: number, tz: TZ) {
  const [y, m, d] = dateYmd.split("-").map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d, hh - OFFSET[tz], mm);
}
const ymd = (ms: number, tz: TZ) => new Date(ms + OFFSET[tz] * 3600_000).toISOString().slice(0, 10);

// ---------- Wilayah & lokasi ----------
const REGION_KIND: Record<string, "Kota" | "Kabupaten" | "Kota Adm."> = { "Jakarta Selatan": "Kota Adm.", Sleman: "Kabupaten", Badung: "Kabupaten" };
const REGIONS: Region[] = [
  ["DKI Jakarta", "Jakarta Selatan", "Asia/Jakarta"], ["Jawa Barat", "Depok", "Asia/Jakarta"], ["Jawa Barat", "Bandung", "Asia/Jakarta"],
  ["Jawa Barat", "Bogor", "Asia/Jakarta"], ["Banten", "Tangerang Selatan", "Asia/Jakarta"], ["Jawa Tengah", "Semarang", "Asia/Jakarta"],
  ["DI Yogyakarta", "Sleman", "Asia/Jakarta"], ["Jawa Timur", "Surabaya", "Asia/Jakarta"], ["Jawa Timur", "Malang", "Asia/Jakarta"],
  ["Sumatera Utara", "Medan", "Asia/Jakarta"], ["Sumatera Barat", "Padang", "Asia/Jakarta"], ["Bali", "Denpasar", "Asia/Makassar"],
  ["Bali", "Badung", "Asia/Makassar"], ["Sulawesi Selatan", "Makassar", "Asia/Makassar"], ["Kalimantan Timur", "Balikpapan", "Asia/Makassar"],
  ["Nusa Tenggara Barat", "Mataram", "Asia/Makassar"], ["Papua", "Jayapura", "Asia/Jayapura"], ["Maluku", "Ambon", "Asia/Jayapura"],
].map(([province, city, tz], i) => ({ id: `rg-${pad(i + 1, 2)}`, province: province!, city: city!, tz: tz as TZ, active: true, kind: REGION_KIND[city!] ?? "Kota" }));
const rg = (city: string) => REGIONS.find((r) => r.city === city)!;

const LOC: [string, string, LocationType, number][] = [
  ["Balairung Universitas Indonesia", "Depok", "Gedung wisuda", 6], ["Danau Kenanga UI", "Depok", "Kampus", 4],
  ["Sasana Budaya Ganesa ITB", "Bandung", "Gedung wisuda", 5], ["Gedung Serbaguna Telkom University", "Bandung", "Gedung wisuda", 6],
  ["Gedung Sate", "Bandung", "Outdoor", 3], ["Kebun Raya Bogor", "Bogor", "Taman", 4], ["Graha Widya Wisuda IPB", "Bogor", "Gedung wisuda", 5],
  ["Taman Langsat", "Jakarta Selatan", "Taman", 3], ["Gedung The Tribrata", "Jakarta Selatan", "Venue pernikahan", 2],
  ["Menara Astra Lt. 3", "Jakarta Selatan", "Gedung kantor", 2], ["QBig BSD", "Tangerang Selatan", "Outdoor", 3],
  ["Gedung Prof. Soedarto UNDIP", "Semarang", "Gedung wisuda", 5], ["Kota Lama Semarang", "Semarang", "Outdoor", 3],
  ["Grha Sabha Pramana UGM", "Sleman", "Gedung wisuda", 6], ["Studio Mitra Jakal", "Sleman", "Studio mitra", 2],
  ["Airlangga Convention Center", "Surabaya", "Gedung wisuda", 5], ["Taman Bungkul", "Surabaya", "Taman", 3],
  ["Samantha Krida Universitas Brawijaya", "Malang", "Gedung wisuda", 5], ["Gedung Auditorium USU", "Medan", "Gedung wisuda", 4],
  ["Masjid Raya Al-Mashun (area taman)", "Medan", "Outdoor", 2], ["Pantai Air Manis", "Padang", "Pantai", 2],
  ["Pantai Melasti", "Badung", "Pantai", 3], ["Auditorium Widya Sabha Udayana", "Badung", "Gedung wisuda", 4],
  ["The Mulia Bali Chapel", "Badung", "Venue pernikahan", 1], ["Lapangan Renon", "Denpasar", "Taman", 3],
  ["Baruga AP Pettarani UNHAS", "Makassar", "Gedung wisuda", 5], ["Pantai Losari", "Makassar", "Pantai", 3],
  ["Dome Balikpapan", "Balikpapan", "Venue pernikahan", 2], ["Pantai Senggigi", "Mataram", "Pantai", 2],
  ["Auditorium Universitas Cenderawasih", "Jayapura", "Gedung wisuda", 3], ["Pantai Base G", "Jayapura", "Pantai", 2],
  ["Auditorium Universitas Pattimura", "Ambon", "Gedung wisuda", 3],
];
const LOCATIONS: Location[] = LOC.map(([name, city, type, cap], i) => ({
  id: `loc-${pad(i + 1, 3)}`, name, regionId: rg(city).id, type, address: `${name}, ${city}`,
  meetingPoint: type === "Gedung wisuda" ? "Lobi utama, dekat pintu keluar wisudawan" : type === "Pantai" ? "Area parkir utama" : "Gerbang utama",
  access: type === "Gedung wisuda" ? "Area foto di luar gedung; tidak boleh masuk ruang sidang." : "Akses umum; siapkan tiket masuk bila ada.",
  capacityPerSlot: cap, openHour: type === "Pantai" ? 6 : 7, closeHour: type === "Pantai" ? 18 : 17, active: !(i === 20),
}));

// ---------- Paket, add-on, event, promo ----------
const PKG: [string, ServiceType, number, number, number, number, number, number][] = [
  // name, service, duration, photographers, photos, edited, etaDays, basePrice
  ["Wisuda Basic", "Wisuda", 30, 1, 60, 15, 5, 450_000], ["Wisuda Plus Keluarga", "Wisuda", 60, 1, 120, 30, 7, 850_000],
  ["Wisuda Group (5 orang)", "Wisuda", 60, 1, 150, 40, 7, 1_250_000], ["Prewedding Outdoor", "Prewedding", 180, 1, 300, 50, 14, 3_500_000],
  ["Prewedding Premium", "Prewedding", 300, 2, 500, 80, 21, 6_500_000], ["Wedding Akad", "Wedding", 240, 1, 400, 100, 21, 5_000_000],
  ["Wedding Full Day", "Wedding", 600, 2, 1000, 200, 30, 12_000_000], ["Couple Session", "Couple", 90, 1, 150, 25, 7, 1_200_000],
  ["Family Session", "Family", 90, 1, 150, 30, 7, 1_300_000], ["Personal Branding", "Personal", 60, 1, 100, 20, 5, 900_000],
  ["Event Dokumentasi 4 Jam", "Event", 240, 1, 400, 80, 7, 3_000_000], ["Corporate Headshot (per 10 orang)", "Corporate", 120, 1, 200, 20, 5, 2_500_000],
];
const regionFactor = (regionId: string) => {
  const r = REGIONS.find((x) => x.id === regionId)!;
  return r.city === "Jakarta Selatan" || r.city === "Badung" ? 1.2 : r.tz === "Asia/Jayapura" ? 1.15 : r.city === "Sleman" || r.city === "Malang" ? 0.9 : 1;
};
const serviceLocTypes: Record<ServiceType, LocationType[]> = {
  Wisuda: ["Gedung wisuda", "Kampus"], Prewedding: ["Taman", "Pantai", "Outdoor", "Studio mitra"], Wedding: ["Venue pernikahan"],
  Couple: ["Taman", "Pantai", "Outdoor"], Family: ["Taman", "Studio mitra", "Outdoor"], Personal: ["Studio mitra", "Outdoor", "Taman"],
  Event: ["Gedung kantor", "Venue pernikahan"], Corporate: ["Gedung kantor", "Studio mitra"],
};
const round = (n: number) => Math.round(n / 25_000) * 25_000;
const PACKAGES: Package[] = PKG.map(([name, service, durationMin, photographers, photos, edited, etaDays, base], i) => ({
  id: `pkg-${pad(i + 1, 2)}`, name, service, durationMin, photographers, photos, edited, etaDays,
  description: `${name}: ${photos} file foto, ${edited} foto edit, durasi ${durationMin} menit.`,
  facilities: ["File resolusi penuh di Google Drive", "Halaman tracking progres", ...(photographers > 1 ? ["2 fotografer"] : [])],
  addOnIds: [], active: i !== 11 || true,
  locations: LOCATIONS.filter((l) => serviceLocTypes[service].includes(l.type)).map((l) => ({ locationId: l.id, price: round(base * regionFactor(l.regionId)), active: l.active, durationMin: service === "Wisuda" && l.capacityPerSlot <= 3 ? durationMin + 15 : undefined })),
}));
// Lokasi pilihan pelanggan: satu per kota. Pelanggan mengetik alamatnya sendiri; kapasitas dibatasi oleh fotografer, bukan tempat.
const CUSTOM_LOCATIONS: Location[] = REGIONS.map((r) => ({
  id: `loc-c-${r.id.slice(3)}`, name: `Lokasi pilihanmu · ${r.city}`, regionId: r.id, type: "Lokasi pelanggan" as LocationType, address: `Alamat diisi pelanggan, ${r.city}`,
  meetingPoint: "Sesuai alamat yang diisi pelanggan", access: "Pelanggan memastikan izin, tiket masuk, dan akses lokasi.", capacityPerSlot: 99, openHour: 6, closeHour: 19, active: true,
}));
PACKAGES.forEach((p) => CUSTOM_LOCATIONS.forEach((l) => p.locations.push({ locationId: l.id, price: round(PKG[Number(p.id.slice(4)) - 1]![7] * regionFactor(l.regionId)), active: true })));
const PKG_COPY: Record<string, [string, string[]]> = {
  "Wisuda Basic": ["Sesi singkat untuk wisudawan sendiri atau berdua. Cocok untuk foto toga, foto bareng sahabat, dan potret close-up dengan latar kampus.", ["Arahan pose dari fotografer", "Foto solo + 1–2 orang", "Retouch kulit & warna natural"]],
  "Wisuda Plus Keluarga": ["Sesi lebih panjang untuk wisudawan bersama orang tua dan keluarga inti, termasuk foto formal dan candid.", ["Foto solo, keluarga inti & besar", "Hingga 10 orang dalam frame", "Retouch kulit & warna natural"]],
  "Wisuda Group (5 orang)": ["Untuk geng kampus yang wisuda bareng. Satu sesi untuk lima wisudawan, masing-masing dapat foto solo dan foto grup.", ["5 wisudawan, foto solo tiap orang", "Foto grup kreatif", "File dibagi per orang"]],
  "Prewedding Outdoor": ["Sesi santai di satu lokasi outdoor pilihan kalian, fokus pada cerita dan cahaya alami.", ["1 lokasi, 2 kali ganti outfit", "Konsep & moodboard bersama fotografer", "Color grading sinematik"]],
  "Prewedding Premium": ["Sesi lengkap dua lokasi dengan dua fotografer untuk variasi angle dan cerita yang lebih utuh.", ["2 lokasi, 3 kali ganti outfit", "2 fotografer", "Konsep, moodboard & rundown"]],
  "Wedding Akad": ["Dokumentasi akad nikah atau pemberkatan, dari persiapan hingga sesi foto keluarga.", ["Persiapan, akad & keluarga", "Foto detail dekorasi & cincin", "Sneak peek 10 foto H+2"]],
  "Wedding Full Day": ["Dokumentasi penuh dari persiapan, akad, hingga resepsi, dengan dua fotografer agar tidak ada momen terlewat.", ["Persiapan sampai resepsi", "2 fotografer", "Sneak peek 20 foto H+2"]],
  "Couple Session": ["Sesi berdua untuk anniversary, lamaran kecil, atau sekadar merayakan hubungan kalian.", ["1 lokasi, 1 kali ganti outfit", "Arahan pose natural", "Color grading hangat"]],
  "Family Session": ["Foto keluarga hangat di taman, rumah, atau tempat favorit keluarga — anak-anak dan kakek nenek ikut.", ["Hingga 10 orang", "Foto keluarga besar & per keluarga inti", "Ramah anak, tempo santai"]],
  "Personal Branding": ["Potret profesional untuk LinkedIn, portofolio, atau media sosial bisnismu.", ["2 kali ganti outfit", "Headshot & half body", "Retouch profesional"]],
  "Event Dokumentasi 4 Jam": ["Dokumentasi acara seperti seminar, ulang tahun, atau peluncuran produk selama 4 jam.", ["Liputan acara 4 jam", "Foto peserta & pembicara", "Sneak peek di hari yang sama"]],
  "Corporate Headshot (per 10 orang)": ["Headshot seragam untuk tim kantor, dengan latar dan pencahayaan konsisten.", ["10 orang per sesi", "Latar seragam", "Retouch profesional"]],
};
PACKAGES.forEach((p) => { const c = PKG_COPY[p.name]; if (c) { p.description = c[0]; p.facilities = [...c[1], "File resolusi penuh di Google Drive pribadi", "Halaman tracking progres"]; } });

const ADDONS: AddOn[] = [
  ["Tambahan durasi 30 menit", 250_000], ["Tambahan 10 foto edit", 150_000], ["Tambahan anggota keluarga", 100_000],
  ["Tambahan fotografer", 750_000], ["Video highlight 1 menit", 600_000], ["Cetak foto 10R + bingkai", 200_000],
].map(([name, price], i) => ({ id: `ad-${i + 1}`, name: name as string, price: price as number, packageIds: PACKAGES.filter((p) => i === 3 ? p.photographers === 1 : true).map((p) => p.id), locationIds: [], active: i !== 5 }));
PACKAGES.forEach((p) => (p.addOnIds = ADDONS.filter((a) => a.packageIds.includes(p.id)).map((a) => a.id)));

const EVENTS: PhotoEvent[] = [
  ["Wisuda Universitas Indonesia Desember 2026", "Wisuda", "loc-001", "2026-12-01", "2026-12-06"],
  ["Wisuda Telkom University Periode II", "Wisuda", "loc-004", "2026-12-02", "2026-12-04"],
  ["Wisuda Universitas Gadjah Mada Desember", "Wisuda", "loc-014", "2026-12-08", "2026-12-10"],
  ["Wisuda ITB Oktober", "Wisuda", "loc-003", "2026-10-17", "2026-10-18"],
  ["Wisuda UNHAS Desember", "Wisuda", "loc-026", "2026-12-05", "2026-12-07"],
  ["Wisuda Universitas Udayana", "Wisuda", "loc-023", "2026-12-12", "2026-12-13"],
  ["Gathering Akhir Tahun PT Astra", "Corporate", "loc-010", "2026-12-18", "2026-12-18"],
].map(([name, type, locationId, start, end], i) => ({
  id: `ev-${i + 1}`, name: name!, type: type!, locationId: locationId!, start: start!, end: end!, capacityPerDay: type === "Wisuda" ? 60 : 12,
  packageIds: PACKAGES.filter((p) => (type === "Wisuda" ? p.service === "Wisuda" : p.service === "Corporate" || p.service === "Event")).map((p) => p.id),
  status: end! < "2026-12-03" ? "Selesai" : start! <= "2026-12-03" ? "Berlangsung" : "Dibuka",
}));
PACKAGES.forEach((p) => { if (p.service === "Corporate") p.eventId = "ev-7"; });

const PROMOS: Promo[] = [
  { id: "pr-1", code: "WISUDA10", type: "percent", value: 10, start: "2026-11-01", end: "2026-12-31", limit: 500, used: 137, minTotal: 400_000, locationIds: [], packageIds: PACKAGES.filter((p) => p.service === "Wisuda").map((p) => p.id), active: true },
  { id: "pr-2", code: "AKHIRTAHUN", type: "amount", value: 250_000, start: "2026-12-01", end: "2026-12-31", limit: 100, used: 21, minTotal: 2_000_000, locationIds: [], packageIds: [], active: true },
  { id: "pr-4", code: "PREWEDDES", type: "percent", value: 15, start: "2026-12-01", end: "2027-01-15", limit: 40, used: 9, minTotal: 2_000_000, locationIds: [], packageIds: PACKAGES.filter((p) => p.service === "Prewedding").map((p) => p.id), active: true },
  { id: "pr-5", code: "KELUARGA20", type: "percent", value: 20, start: "2026-12-01", end: "2026-12-31", limit: 60, used: 23, minTotal: 1_000_000, locationIds: [], packageIds: PACKAGES.filter((p) => p.service === "Family").map((p) => p.id), active: true },
  { id: "pr-3", code: "BALI15", type: "percent", value: 15, start: "2026-09-01", end: "2026-11-30", limit: 50, used: 50, minTotal: 1_000_000, locationIds: LOCATIONS.filter((l) => l.regionId === rg("Badung").id).map((l) => l.id), packageIds: [], active: false },
];

// ---------- Orang ----------
const FIRST = ["Nadia", "Raka", "Dimas", "Putri", "Andi", "Siti", "Budi", "Rina", "Fajar", "Lina", "Ayu", "Bayu", "Citra", "Dewi", "Eka", "Fikri", "Gita", "Hana", "Indah", "Joko", "Kevin", "Laras", "Maya", "Nanda", "Oki", "Prita", "Qori", "Rizky", "Sari", "Tegar", "Umi", "Vina", "Wahyu", "Yoga", "Zahra", "Arif", "Bella", "Daffa", "Farah", "Galih", "Hendra", "Intan", "Kirana", "Lukman", "Mega", "Nabila", "Putra", "Ratna", "Salsa", "Tiara", "Wulan", "Yusuf", "Agus", "Made", "Ketut", "Wayan", "Komang", "Andi Muh.", "Rahmat", "Theresia", "Yohanes", "Marthen"];
const LAST = ["Pratama", "Wibowo", "Putri", "Saputra", "Lestari", "Santoso", "Hidayat", "Nugroho", "Kusuma", "Wijaya", "Siregar", "Nasution", "Harahap", "Simanjuntak", "Gunawan", "Setiawan", "Rahmawati", "Permata", "Utami", "Halim", "Tanjung", "Sinaga", "Pangaribuan", "Suryadi", "Rahman", "Syahputra", "Mahendra", "Adnyana", "Wirawan", "Sudarsana", "Hasanuddin", "Pattiasina", "Wanggai", "Kogoya", "Ramadhan", "Kurniawan", "Febrianti", "Anggraini"];
const phone = () => `08${pick(["11", "12", "13", "21", "52", "56", "57", "58", "77", "78", "81", "95"])}${int(1000, 9999)}${int(1000, 9999)}`;
const personName = () => `${pick(FIRST)} ${pick(LAST)}`;
const mail = (n: string) => `${n.toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "")}${int(1, 99)}@${pick(["gmail.com", "yahoo.co.id", "outlook.com", "mail.com"])}`;

const BANKS = ["BCA", "Mandiri", "BRI", "BNI", "BSI", "CIMB Niaga", "Permata"];
const FREELANCERS: Freelancer[] = [];
REGIONS.forEach((r) => {
  const n = r.tz === "Asia/Jakarta" ? (r.city === "Jakarta Selatan" || r.city === "Bandung" || r.city === "Depok" ? 18 : 12) : r.tz === "Asia/Makassar" ? 10 : 5;
  for (let i = 0; i < n; i++) {
    const name = personName();
    const neighbors = REGIONS.filter((x) => x.province === r.province && x.id !== r.id).map((x) => x.id);
    const skills = Array.from(new Set<ServiceType>(["Wisuda", pick(["Prewedding", "Couple", "Family", "Personal"] as const), ...(chance(0.4) ? [pick(["Wedding", "Event", "Corporate"] as const)] : [])]));
    FREELANCERS.push({
      id: `fl-${pad(FREELANCERS.length + 1, 3)}`, name, phone: phone(), email: mail(name), regionId: r.id,
      coverage: [r.id, ...neighbors.filter(() => chance(0.6))], skills, canEdit: chance(0.92),
      rate: round(pick([250_000, 300_000, 350_000, 400_000, 500_000])), maxSessionsPerDay: pick([4, 5, 6, 8]), maxEditing: pick([4, 6, 8]),
      bank: { name: pick(BANKS), last4: String(int(1000, 9999)), holder: name, verified: chance(0.94) },
      active: chance(0.96), onTimeRate: Math.min(1, 0.72 + rnd() * 0.28), joinedAt: iso(NOW.getTime() - int(30, 900) * DAY),
      offDays: chance(0.5) ? [pick([0, 1, 2])] : [],
      blockedDates: chance(0.25) ? [`2026-12-${pad(int(6, 28), 2)}`] : [],
    });
  }
});

const CUSTOMERS: Customer[] = [];
const regionWeights = REGIONS.map((r) => (r.tz === "Asia/Jakarta" ? 6 : r.tz === "Asia/Makassar" ? 3 : 1));
const pickRegion = () => { let t = rnd() * regionWeights.reduce((a, b) => a + b, 0); for (let i = 0; i < REGIONS.length; i++) { t -= regionWeights[i]!; if (t <= 0) return REGIONS[i]!; } return REGIONS[0]!; };

// ---------- Booking ----------
const BOOKINGS: Booking[] = [];
const ASSIGNMENTS: Assignment[] = [];
const TRANSACTIONS: Transaction[] = [];
const FOLDERS: Folder[] = [];
const INVOICES: Invoice[] = [];
const EARNINGS: Earning[] = [];
const MESSAGES: MessageLog[] = [];
let bkSeq = 7001, trxSeq = 50001, asSeq = 1, msgSeq = 1, earnSeq = 1;

const busy = new Map<string, [number, number][]>(); // freelancerId -> intervals
const locBusy = new Map<string, [number, number][]>();
const locFits = (loc: Location, s: number, e: number) => (locBusy.get(loc.id) ?? []).filter(([a, b]) => s < b && a < e).length < loc.capacityPerSlot;
const locOccupy = (id: string, s: number, e: number) => locBusy.set(id, [...(locBusy.get(id) ?? []), [s, e]]);
const isFree = (fid: string, s: number, e: number) => !(busy.get(fid) ?? []).some(([a, b]) => s < b + 60 * MIN && a < e + 60 * MIN);
const occupy = (fid: string, s: number, e: number) => busy.set(fid, [...(busy.get(fid) ?? []), [s, e]]);

function statusFor(endMs: number, eta: number, rawReady: boolean): WorkStatus {
  const now = NOW.getTime();
  if (endMs > now) return "scheduled";
  const ago = (now - endMs) / DAY;
  if (ago < 0.6) return rawReady ? "session_done" : "session_done";
  if (ago < 1.5) return rawReady ? (chance(0.5) ? "editing_queue" : "editing") : "session_done";
  if (ago < eta * 0.9) return pick(["editing", "editing", "editing_queue"] as const);
  if (ago < eta + 3) return pick(["editing", "editing_done", "editing_done", "delivered"] as const);
  return chance(0.93) ? "delivered" : "editing_done";
}

function makeBooking(dateYmd: string, loc: Location, pkg: Package, startHour: number, startMin: number, eventId?: string, forceCustomer?: Customer): Booking | null {
  const region = REGIONS.find((r) => r.id === loc.regionId)!;
  const pl = pkg.locations.find((x) => x.locationId === loc.id)!;
  const dur = pl.durationMin ?? pkg.durationMin;
  // Kapasitas lokasi: geser per 30 menit bila slot penuh; lewati bila tetap penuh.
  let s = localToUtc(dateYmd, startHour, startMin, region.tz);
  const closeMs = localToUtc(dateYmd, loc.closeHour, 0, region.tz);
  while (!locFits(loc, s, s + dur * MIN)) { s += 30 * MIN; if (s + dur * MIN > closeMs) return null; }
  const e = s + dur * MIN;
  locOccupy(loc.id, s, e);
  let customer = forceCustomer;
  if (!customer) {
    const cr = chance(0.7) ? region : pickRegion();
    const name = personName();
    customer = { id: `cu-${pad(CUSTOMERS.length + 1, 5)}`, name, phone: phone(), email: mail(name), regionId: cr.id, tags: [], notes: "", createdAt: "" };
    CUSTOMERS.push(customer);
  }
  const addOnId = pkg.addOnIds.length && chance(0.25) ? pick(pkg.addOnIds) : undefined;
  const addOns = addOnId ? [ADDONS.find((a) => a.id === addOnId)!] : [];
  const promo = pkg.service === "Wisuda" && chance(0.18) ? PROMOS[0]! : undefined;
  const base = pl.price;
  const addTotal = addOns.reduce((t, a) => t + a.price, 0);
  const discount = promo ? round(((base + addTotal) * promo.value) / 100) : 0;
  const total = base + addTotal - discount;
  const dpPercent = 50;
  const dp = round((total * dpPercent) / 100);
  const leadDays = pkg.service === "Wisuda" ? int(3, 30) : int(14, 120);
  // Waktu pemesanan selalu di masa lalu (terpisah dari waktu sesi).
  const bookedAt = Math.min(s - leadDays * DAY - int(0, 600) * MIN, NOW.getTime() - int(20, 30 * 24 * 60) * MIN);
  if (!customer.createdAt || bookedAt < Date.parse(customer.createdAt)) customer.createdAt = iso(bookedAt);
  const rawReady = chance(0.85);
  let status = statusFor(e, pkg.etaDays, rawReady);
  const now = NOW.getTime();
  if (s <= now && e > now) status = "in_session";
  let exception: Booking["exception"] = null;
  if (chance(0.012)) exception = "cancelled";
  else if (e < now && chance(0.006)) exception = "no_show";

  const id = `BK-${bkSeq++}`;
  const finalDue = s - DAY;
  // Pembayaran: lunas langsung (30%) atau DP lalu pelunasan.
  const fullUpfront = chance(0.3);
  let payment: Booking["payment"] = fullUpfront ? "paid" : "dp";
  if (!fullUpfront && (finalDue < now || chance(0.35))) payment = chance(finalDue < now ? 0.93 : 0.5) ? "paid" : "dp";
  if (exception === "cancelled" && chance(0.5)) payment = "refund";
  // Default kebijakan: foto hanya dikirim bila sudah lunas.
  if (status === "delivered" && payment !== "paid") status = "editing_done";

  const b: Booking = {
    id, customerId: customer.id, packageId: pkg.id, locationId: loc.id, eventId, bookedAt: iso(bookedAt), start: iso(s), end: iso(e), durationMin: dur,
    price: { base, addOns: addOns.map((a) => ({ id: a.id, name: a.name, price: a.price })), discount, promoCode: promo?.code, total, dp, dpPercent },
    status, exception, payment, finalDue: iso(finalDue), editingDue: iso(e + pkg.etaDays * DAY), priority: false, tags: [], notes: [], reschedules: [],
    trackingToken: hex(24), trackingRevoked: false, rawFiles: 0, editedFiles: 0, version: 1,
  };
  if (["editing_queue", "editing", "editing_done", "delivered"].includes(status)) b.rawFiles = Math.round(pkg.photos * (0.85 + rnd() * 0.3));
  else if (status === "session_done" && rawReady && (now - e) / DAY > 0.3) b.rawFiles = Math.round(pkg.photos * (0.9 + rnd() * 0.2));
  if (status === "editing") b.editedFiles = Math.round(pkg.edited * rnd() * 0.8);
  if (status === "editing_done" || status === "delivered") b.editedFiles = pkg.edited + int(0, 5);
  if (status === "delivered") b.deliveredAt = iso(Math.min(now - 3600_000, Date.parse(b.editingDue!) + (chance(0.88) ? -int(1, 4) * DAY : int(1, 2) * DAY) + int(0, 300) * MIN));
  if (chance(0.06)) b.tags.push(pick(["VIP", "Repeat", "Keluarga besar", "Butuh MUA"]));
  if (status === "editing" && chance(0.08)) b.priority = true;
  if (chance(0.06)) b.reschedules.push({ at: iso(Math.min(bookedAt + 2 * DAY, NOW.getTime() - HOUR_)), by: "Admin", from: { start: iso(s + DAY), end: iso(e + DAY) }, to: { start: iso(s), end: iso(e) } });
  BOOKINGS.push(b);

  // Transaksi (booking aktif = minimal DP/FULL sukses)
  const method = () => pick(["QRIS", "QRIS", "Virtual Account", "Virtual Account", "Transfer bank"] as const);
  const m1 = method();
  TRANSACTIONS.push({ id: `TRX-${trxSeq++}`, bookingId: id, kind: fullUpfront ? "FULL" : "DP", method: m1, amount: fullUpfront ? total : dp, at: iso(Math.min(bookedAt + int(3, 150) * MIN, NOW.getTime() - MIN)), status: "success", gatewayRef: m1 === "Transfer bank" ? undefined : `xnd_${hex(14)}`, proof: { status: m1 === "Transfer bank" ? "accepted" : chance(0.7) ? "accepted" : "none", file: `bukti-${id}-dp.jpg` }, manual: m1 === "Transfer bank" });
  if (!fullUpfront) {
    if (payment === "paid") {
      const m2 = method();
      TRANSACTIONS.push({ id: `TRX-${trxSeq++}`, bookingId: id, kind: "FINAL", method: m2, amount: total - dp, at: iso(Math.min(finalDue - int(0, 4) * DAY, now - 3600_000)), status: "success", gatewayRef: m2 === "Transfer bank" ? undefined : `xnd_${hex(14)}`, proof: { status: "accepted", file: `bukti-${id}-final.jpg` }, manual: m2 === "Transfer bank" });
    } else if (exception === null && s > now && finalDue - now < 4 * DAY && chance(0.35)) {
      // Pelunasan manual menunggu verifikasi admin
      TRANSACTIONS.push({ id: `TRX-${trxSeq++}`, bookingId: id, kind: "FINAL", method: "Transfer bank", amount: total - dp, at: iso(now - int(10, 900) * MIN), status: "processing", proof: { status: "uploaded", file: `bukti-${id}-final.jpg` }, manual: true });
    } else if (chance(0.05)) {
      TRANSACTIONS.push({ id: `TRX-${trxSeq++}`, bookingId: id, kind: "FINAL", method: "QRIS", amount: total - dp, at: iso(now - int(60, 4000) * MIN), status: chance(0.5) ? "failed" : "expired", gatewayRef: `xnd_${hex(14)}`, proof: { status: "none" }, manual: false });
    }
  }
  if (payment === "refund") TRANSACTIONS.push({ id: `TRX-${trxSeq++}`, bookingId: id, kind: "DP", method: m1, amount: -dp, at: iso(Math.min(bookedAt + 3 * DAY, NOW.getTime() - HOUR_)), status: "refunded", gatewayRef: `rfd_${hex(12)}`, proof: { status: "none" }, manual: false });

  INVOICES.push({ id: `INV-2026-${pad(bkSeq - 7001, 5)}`, bookingId: id, issuedAt: b.bookedAt, dueAt: b.finalDue, sentVia: chance(0.9) ? ["WhatsApp", "Email"] : ["Email"] });

  // Penugasan: fotografer (otomatis jadi editor default)
  if (exception !== "cancelled") {
    const candidates = FREELANCERS.filter((f) => f.active && f.coverage.includes(loc.regionId) && f.skills.includes(pkg.service));
    const free = candidates.filter((f) => isFree(f.id, s, e));
    const soon = s - now < 10 * DAY && s > now;
    const leaveUnassigned = soon && chance(0.06);
    const forceConflict = soon && !leaveUnassigned && chance(0.006) && candidates.length;
    const chosen: Freelancer[] = [];
    if (!leaveUnassigned) {
      const past = e <= now;
      const fallback = FREELANCERS.filter((f) => f.active && f.canEdit && f.regionId === loc.regionId);
      const pool = forceConflict ? candidates : free.length ? free : past ? (candidates.length ? candidates : fallback.length ? fallback : FREELANCERS.filter((f) => f.active)) : free;
      for (let k = 0; k < pkg.photographers && pool.length; k++) {
        const f = pool[int(0, pool.length - 1)]!;
        if (!chosen.includes(f)) chosen.push(f);
      }
    }
    chosen.forEach((f, idx) => {
      occupy(f.id, s, e);
      const offered = soon && !forceConflict && chance(0.07);
      const declined = !offered && soon && chance(0.015);
      const a: Assignment = { id: `AS-${pad(asSeq++, 5)}`, bookingId: id, freelancerId: f.id, role: "photographer", status: offered ? "offered" : declined ? "declined" : "accepted", fee: f.rate * (pkg.durationMin >= 240 ? 3 : pkg.durationMin >= 120 ? 2 : 1), createdAt: iso(Math.min(bookedAt + 2 * 3600_000, NOW.getTime() - MIN)), respondBy: iso(Math.min(s - 6 * 3600_000, now + int(2, 30) * 3600_000)), source: chance(0.7) ? "auto" : "manual" };
      ASSIGNMENTS.push(a);
      if (a.status !== "accepted") return;
      // Editor default = fotografer; sesekali editing dialihkan
      const reassign = idx === 0 && ["editing", "editing_done", "delivered"].includes(status) && chance(0.06);
      if (idx === 0) {
        const editor = reassign ? pick(FREELANCERS.filter((x) => x.canEdit && x.id !== f.id && x.active)) : f;
        if (reassign) ASSIGNMENTS.push({ id: `AS-${pad(asSeq++, 5)}`, bookingId: id, freelancerId: editor.id, role: "editor", status: "accepted", fee: round(a.fee * 0.3), createdAt: iso(e + DAY), respondBy: iso(e + 2 * DAY), source: "manual" });
        const eligible = (status === "delivered") && payment === "paid";
        const old = s < now - 40 * DAY;
        const earnStatus = old && eligible ? "paid" : eligible ? (chance(0.85) ? "eligible" : "paid") : "pending";
        EARNINGS.push({ id: `ER-${pad(earnSeq++, 5)}`, bookingId: id, freelancerId: f.id, assignmentId: a.id, kind: reassign ? "Sesi" : "Sesi + editing", amount: reassign ? a.fee - round(a.fee * 0.3) : a.fee, adjustment: 0, status: earnStatus });
        if (reassign) EARNINGS.push({ id: `ER-${pad(earnSeq++, 5)}`, bookingId: id, freelancerId: editor.id, assignmentId: ASSIGNMENTS.at(-1)!.id, kind: "Editing (alih)", amount: round(a.fee * 0.3), adjustment: 0, status: earnStatus });
      } else {
        EARNINGS.push({ id: `ER-${pad(earnSeq++, 5)}`, bookingId: id, freelancerId: f.id, assignmentId: a.id, kind: "Sesi", amount: a.fee, adjustment: 0, status: status === "delivered" && payment === "paid" ? "eligible" : "pending" });
      }
    });
  }

  // Folder Google Drive (dibuat setelah booking terkonfirmasi)
  if (exception !== "cancelled") {
    const region2 = REGIONS.find((r) => r.id === loc.regionId)!;
    const d = new Date(s + OFFSET[region2.tz] * 3600_000);
    const failed = chance(0.008), perm = !failed && chance(0.006), stale = !failed && !perm && chance(0.02);
    FOLDERS.push({
      bookingId: id, driveId: failed ? "" : `sim_${hex(18)}`,
      path: `Photography Business/${region2.province}/${region2.city}/${loc.name}/${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1, 2)}/${ymd(s, region2.tz)}/${id} - ${customer.name}`,
      status: failed ? "failed" : perm ? "permission" : stale ? "sync_stale" : "ok",
      error: failed ? "Kuota API Drive terlampaui saat membuat subfolder (simulasi)" : perm ? "Akses pelanggan belum diberikan ke 04. Hasil Editing" : undefined,
      counts: { payment: TRANSACTIONS.filter((t) => t.bookingId === id && t.proof.status !== "none").length, customer: chance(0.2) ? int(1, 6) : 0, raw: failed ? 0 : b.rawFiles, edited: failed ? 0 : b.editedFiles },
      lastSync: iso(now - int(5, 600) * MIN), shared: { customer: ["editing", "editing_done", "delivered"].includes(status) && !perm, freelancerIds: [] },
    });
  }
  return b;
}

// Distribusi booking: 15 Okt – 31 Des 2026, puncak di sekitar hari ini & periode wisuda.
const start = Date.UTC(2026, 9, 15);
const end = Date.UTC(2026, 11, 31);
for (let t = start; t <= end; t += DAY) {
  const date = new Date(t).toISOString().slice(0, 10);
  const dow = new Date(t).getUTCDay();
  const near = Math.abs(t - NOW.getTime()) < 12 * DAY;
  let n = (dow === 0 || dow === 6 ? 14 : 8) + (near ? 6 : 0);
  if (t > NOW.getTime() + 20 * DAY) n = Math.round(n * 0.45);
  for (let i = 0; i < n; i++) {
    const loc = pick(LOCATIONS.filter((l) => l.active));
    const pkgs = PACKAGES.filter((p) => p.locations.some((x) => x.locationId === loc.id) && !p.eventId);
    if (!pkgs.length) continue;
    const pkg = pick(pkgs);
    const hour = int(loc.openHour + 1, Math.max(loc.openHour + 1, loc.closeHour - Math.ceil(pkg.durationMin / 60) - 1));
    makeBooking(date, loc, pkg, hour, pick([0, 30]));
  }
}
// Booking event wisuda (banyak pelanggan di satu lokasi & hari)
EVENTS.filter((e) => e.type === "Wisuda").forEach((ev) => {
  const loc = LOCATIONS.find((l) => l.id === ev.locationId)!;
  for (let t = Date.parse(ev.start + "T00:00:00Z"); t <= Date.parse(ev.end + "T00:00:00Z"); t += DAY) {
    const date = new Date(t).toISOString().slice(0, 10);
    const n = t > NOW.getTime() + 2 * DAY ? int(14, 22) : int(22, 34);
    for (let i = 0; i < n; i++) makeBooking(date, loc, pick(PACKAGES.filter((p) => ev.packageIds.includes(p.id))), int(8, 15), pick([0, 15, 30, 45]), ev.id);
  }
});
// Pelanggan berulang
for (let i = 0; i < 40; i++) {
  const c = pick(CUSTOMERS);
  const b = BOOKINGS.find((x) => x.customerId === c.id)!;
  const loc = LOCATIONS.find((l) => l.id === b.locationId)!;
  const pkgs = PACKAGES.filter((p) => p.locations.some((x) => x.locationId === loc.id) && !p.eventId);
  if (pkgs.length) { const nb = makeBooking(`2026-12-${pad(int(5, 28), 2)}`, loc, pick(pkgs), int(8, 14), 0, undefined, c); if (nb) nb.tags.push("Repeat"); }
}
// Kemungkinan duplikat pelanggan (nomor sama, nama beda ejaan)
CUSTOMERS.slice(10, 14).forEach((c, i) => {
  const dup: Customer = { ...c, id: `cu-${pad(CUSTOMERS.length + 1, 5)}`, name: c.name.replace(/a/, "aa"), email: mail(c.name), possibleDuplicateOf: c.id, createdAt: iso(NOW.getTime() - (i + 1) * DAY) };
  CUSTOMERS.push(dup);
});
BOOKINGS.sort((a, b) => a.start.localeCompare(b.start));

// Freelancer berbagi akses folder (foto mentah & hasil) sesuai penugasan
FOLDERS.forEach((f) => { f.shared.freelancerIds = ASSIGNMENTS.filter((a) => a.bookingId === f.bookingId && a.status === "accepted").map((a) => a.freelancerId); });

// ---------- Reservasi checkout (belum bayar — bukan booking aktif) ----------
const RESERVATIONS: Reservation[] = Array.from({ length: 46 }, (_, i) => {
  const loc = pick(LOCATIONS.filter((l) => l.active));
  const pkg = pick(PACKAGES.filter((p) => p.locations.some((x) => x.locationId === loc.id)));
  const reg = REGIONS.find((r) => r.id === loc.regionId)!;
  const s = localToUtc(`2026-12-${pad(int(5, 24), 2)}`, int(8, 15), 0, reg.tz);
  const created = NOW.getTime() - int(5, 600) * MIN;
  const exp = created + 180 * MIN;
  const status: Reservation["status"] = i < 2 ? "late_payment" : exp < NOW.getTime() ? "expired" : "pending";
  return { id: `RSV-${pad(9100 + i, 5)}`, customerName: personName(), phone: phone(), packageId: pkg.id, locationId: loc.id, start: iso(s), end: iso(s + pkg.durationMin * MIN), createdAt: iso(created), expiresAt: iso(exp), status, amount: round((pkg.locations.find((x) => x.locationId === loc.id)!.price * 50) / 100), paidAt: status === "late_payment" ? iso(exp + int(10, 50) * MIN) : undefined };
});

// ---------- Batch payout historis ----------
const BATCHES: PayoutBatch[] = [];
const paidEarnings = EARNINGS.filter((e) => e.status === "paid");
[["PB-2026-1115", "2026-11-15T03:00:00Z"], ["PB-2026-1122", "2026-11-22T03:00:00Z"], ["PB-2026-1129", "2026-11-29T03:00:00Z"]].forEach(([bid, at], bi) => {
  const slice = paidEarnings.filter((_, i) => i % 3 === bi);
  const byF = new Map<string, Earning[]>();
  slice.forEach((e) => byF.set(e.freelancerId, [...(byF.get(e.freelancerId) ?? []), e]));
  const items = Array.from(byF.entries()).map(([fid, es], k) => {
    const failed = bi === 2 && k % 17 === 3;
    es.forEach((e) => { e.batchId = bid; if (failed) e.status = "failed"; });
    return { freelancerId: fid, earningIds: es.map((e) => e.id), total: es.reduce((t, e) => t + e.amount + e.adjustment, 0), fee: 2_500, status: failed ? "failed" as const : "paid" as const, ref: `disb_${hex(12)}`, reason: failed ? "Rekening tujuan ditolak bank (nama tidak sesuai)" : undefined };
  });
  BATCHES.push({ id: bid!, createdAt: at!, createdBy: "Indra Al Fauzan", status: items.some((x) => x.status === "failed") ? "partial" : "completed", items });
});

// ---------- Pesan WhatsApp (log) ----------
const custOf = (b: Booking) => CUSTOMERS.find((c) => c.id === b.customerId)!;
const pushMsg = (b: Booking, event: string, atMs: number, status: MessageLog["status"], body: string, recipient: "customer" | "freelancer" = "customer", fid?: string) => {
  if (atMs > NOW.getTime()) return;
  const c = custOf(b);
  const f = fid ? FREELANCERS.find((x) => x.id === fid)! : undefined;
  MESSAGES.push({
    id: `WA-${pad(msgSeq++, 6)}`, bookingId: b.id, recipient, recipientId: f ? f.id : c.id, name: f ? f.name : c.name, phone: f ? f.phone : c.phone, event,
    at: iso(atMs), status, attempts: status === "failed" ? int(1, 3) : 1, error: status === "failed" ? pick(["Nomor tidak terdaftar di WhatsApp", "Template belum disetujui untuk kategori ini", "Batas pengiriman per detik terlampaui", "Penerima memblokir nomor bisnis"]) : undefined,
    providerRef: status === "failed" ? undefined : `wamid.${hex(20)}`, idempotencyKey: `${b.id}:${event}:${recipient}:${fid ?? ""}`, body,
  });
};
BOOKINGS.filter((b) => Date.parse(b.bookedAt) > NOW.getTime() - 21 * DAY || Math.abs(Date.parse(b.start) - NOW.getTime()) < 10 * DAY).forEach((b) => {
  const failed = chance(0.025);
  pushMsg(b, "Booking terkonfirmasi", Date.parse(b.bookedAt) + 5 * MIN, failed ? "failed" : pick(["delivered", "read", "read"] as const), `Booking ${b.id} terkonfirmasi.`);
  if (Date.parse(b.start) - DAY < NOW.getTime() && b.status === "scheduled") pushMsg(b, "Pengingat sesi", Date.parse(b.start) - DAY, chance(0.03) ? "failed" : "delivered", "Pengingat sesi besok.");
  if (b.status === "editing") pushMsg(b, "Dalam editing", Date.parse(b.end) + DAY, chance(0.02) ? "failed" : pick(["delivered", "read"] as const), "Foto sedang diedit.");
  if (b.status === "delivered") pushMsg(b, "Foto dikirim", Date.parse(b.deliveredAt!), "read", "Foto siap diakses.");
});
MESSAGES.sort((a, b) => b.at.localeCompare(a.at));

// ---------- Inbox ----------
const CONV_TEXT = [
  "Kak, foto saya sudah bisa diambil belum ya?", "Apakah bisa ganti jam sesi jadi lebih pagi?", "Lokasi titik kumpulnya di sebelah mana kak?",
  "Saya sudah transfer pelunasan, mohon dicek ya.", "Fotografernya sudah dekat? Saya sudah di lobi.", "Bisa tambah satu orang keluarga?",
  "Link tracking saya tidak bisa dibuka.", "Terima kasih, hasilnya bagus sekali!", "Kak, folder hasil editingnya kosong.", "Invoice bisa dikirim via email?",
];
const CONVERSATIONS: Conversation[] = Array.from({ length: 64 }, (_, i) => {
  const b = pick(BOOKINGS.filter((x) => Math.abs(Date.parse(x.start) - NOW.getTime()) < 15 * DAY && !x.exception));
  const c = custOf(b);
  const last = NOW.getTime() - int(3, 3000) * MIN;
  const status: Conversation["status"] = i < 7 ? "unread" : i < 19 ? "needs_reply" : "handled";
  const q = pick(CONV_TEXT);
  return {
    id: `CV-${pad(i + 1, 4)}`, customerId: c.id, bookingIds: BOOKINGS.filter((x) => x.customerId === c.id).map((x) => x.id), status, lastAt: iso(last), internalNotes: [],
    messages: [
      { id: `m${i}-1`, from: "system", text: `Booking ${b.id} terkonfirmasi. Pantau progres di link tracking.`, at: iso(Date.parse(b.bookedAt) + 5 * MIN), status: "read" },
      ...(status === "handled" ? [{ id: `m${i}-2`, from: "customer" as const, text: q, at: iso(last - 40 * MIN) }, { id: `m${i}-3`, from: "admin" as const, text: "Baik kak, sudah kami cek dan perbarui. Silakan lihat halaman tracking ya.", at: iso(last), status: "read" as const }] : [{ id: `m${i}-2`, from: "customer" as const, text: q, at: iso(last) }]),
    ],
  };
});
CONVERSATIONS.sort((a, b) => b.lastAt.localeCompare(a.lastAt));

// ---------- Pengeluaran ----------
const EXPENSES: Expense[] = Array.from({ length: 48 }, (_, i) => {
  const cat = pick(["Transportasi", "Biaya lokasi", "Peralatan", "Akomodasi", "Freelancer tambahan", "Operasional lainnya"] as const);
  const ev = chance(0.3) ? pick(EVENTS) : undefined;
  return {
    id: `EX-${pad(i + 1, 4)}`, date: iso(NOW.getTime() - int(0, 50) * DAY), category: cat,
    amount: round(cat === "Peralatan" ? int(500_000, 6_000_000) : cat === "Akomodasi" ? int(400_000, 2_000_000) : int(50_000, 900_000)),
    locationId: ev?.locationId ?? (chance(0.5) ? pick(LOCATIONS).id : undefined), eventId: ev?.id,
    note: cat === "Transportasi" ? "Tiket & bensin tim" : cat === "Biaya lokasi" ? "Izin/tiket lokasi" : cat === "Peralatan" ? "Servis lensa / baterai cadangan" : "Biaya operasional",
    proof: chance(0.8) ? `nota-${i + 1}.jpg` : undefined, status: (chance(0.85) ? "Disetujui" : "Draft") as Expense["status"],
  };
}).sort((a, b) => b.date.localeCompare(a.date));

// ---------- Otomatisasi WhatsApp ----------
const tpl = (s: string) => s;
const AUTOMATIONS: AutomationRule[] = [
  ["customer", "booking_confirmed", "Booking terkonfirmasi", "booking_confirmed_v2", "Halo {nama}, booking {booking_id} untuk {paket} pada {jadwal} di {lokasi} sudah terkonfirmasi. Pantau progres di {link_tracking}"],
  ["customer", "photographer_assigned", "Fotografer ditetapkan", "photographer_assigned_v1", "Halo {nama}, fotografer Anda untuk {booking_id} adalah {fotografer}. Detail di {link_tracking}"],
  ["customer", "session_reminder", "Pengingat sesi (H-1)", "session_reminder_v3", "Halo {nama}, besok {jadwal} sesi foto Anda di {lokasi}. Titik temu: {titik_temu}."],
  ["customer", "final_payment_reminder", "Pengingat pelunasan (H-3 & H-1)", "payment_reminder_v2", "Halo {nama}, sisa pembayaran {sisa} untuk {booking_id} jatuh tempo {tenggat}. Bayar di {link_tracking}"],
  ["customer", "final_payment_success", "Pelunasan berhasil", "payment_success_v1", "Terima kasih {nama}, pelunasan {booking_id} sudah kami terima."],
  ["customer", "rescheduled", "Jadwal berubah", "reschedule_v1", "Halo {nama}, jadwal {booking_id} berubah menjadi {jadwal}. Detail di {link_tracking}"],
  ["customer", "session_started", "Sesi berlangsung", "session_started_v1", "Sesi foto {booking_id} sedang berlangsung bersama {fotografer}."],
  ["customer", "session_done", "Sesi selesai", "session_done_v1", "Sesi foto Anda selesai. Foto akan masuk tahap editing."],
  ["customer", "editing_started", "Dalam editing", "editing_started_v2", "Halo {nama}, foto Anda saat ini sedang dalam proses editing.\n\nAnda dapat memantau perkembangan pengerjaan foto dan mengakses folder yang tersedia melalui halaman tracking berikut:\n\n{link_tracking}\n\nTerima kasih telah mempercayakan momen Anda kepada {bisnis}."],
  ["customer", "editing_done", "Editing selesai", "editing_done_v1", "Halo {nama}, editing foto {booking_id} sudah selesai dan sedang disiapkan untuk dikirim."],
  ["customer", "results_ready", "Hasil foto siap diakses", "results_ready_v1", "Halo {nama}, hasil foto Anda siap diakses di {link_tracking}"],
  ["customer", "delivered", "Foto dikirim", "delivered_v1", "Foto {booking_id} sudah dikirim. Terima kasih telah memilih {bisnis}!"],
  ["freelancer", "job_offered", "Penawaran / penugasan pekerjaan", "job_offer_v2", "Halo {freelancer}, ada pekerjaan {paket} di {lokasi} pada {jadwal}. Terima di portal freelancer sebelum {batas_terima}."],
  ["freelancer", "job_confirmed", "Konfirmasi penugasan", "job_confirmed_v1", "Penugasan {booking_id} dikonfirmasi. Kalender Anda sudah diperbarui."],
  ["freelancer", "fl_session_reminder", "Pengingat sesi", "fl_session_reminder_v1", "Pengingat: {jadwal} sesi {booking_id} di {lokasi}."],
  ["freelancer", "fl_rescheduled", "Perubahan jadwal", "fl_reschedule_v1", "Jadwal {booking_id} berubah menjadi {jadwal}."],
  ["freelancer", "upload_reminder", "Pengingat upload foto", "upload_reminder_v1", "Mohon upload foto mentah {booking_id} ke folder 03. Foto Mentah."],
  ["freelancer", "editing_deadline", "Pengingat deadline editing", "editing_deadline_v1", "Deadline editing {booking_id} adalah {deadline}."],
  ["freelancer", "editing_late", "Editing terlambat", "editing_late_v1", "Editing {booking_id} melewati deadline {deadline}. Mohon segera diselesaikan."],
  ["freelancer", "earning_ready", "Honor siap diproses", "earning_ready_v1", "Honor {booking_id} sebesar {honor} siap diproses."],
  ["freelancer", "earning_paid", "Honor berhasil dibayarkan", "earning_paid_v1", "Honor Anda {honor} sudah ditransfer ke {rekening}. Ref: {referensi}."],
].map(([audience, event, label, template, body]) => ({ id: event!, event: event!, label: label!, audience: audience as "customer" | "freelancer", enabled: event !== "session_started", template: tpl(template!), body: body! }));

// ---------- Integrasi (semua adapter simulasi — belum ada kredensial) ----------
const INTEGRATIONS: Integration[] = [
  { key: "drive", name: "Google Drive", status: "simulated", lastSync: iso(NOW.getTime() - 4 * MIN), detail: "Adapter simulasi: folder & file ID dibuat lokal (awalan sim_). Hubungkan akun Google untuk membuat folder sungguhan." },
  { key: "calendar", name: "Google Calendar", status: "simulated", lastSync: iso(NOW.getTime() - 9 * MIN), detail: "Adapter simulasi: event ID kalender disimpan, tidak dikirim ke Google." },
  { key: "whatsapp", name: "WhatsApp Business Platform", status: "simulated", lastSync: iso(NOW.getTime() - 1 * MIN), detail: "Adapter simulasi: pesan masuk antrean dan status diperbarui oleh simulator, bukan oleh Meta." },
  { key: "gateway", name: "Payment gateway", status: "simulated", lastSync: iso(NOW.getTime() - 2 * MIN), detail: "Adapter simulasi (mode sandbox): webhook & payout disimulasikan. Tidak ada uang yang dipindahkan." },
  { key: "email", name: "Email transaksional", status: "disconnected", lastSync: iso(NOW.getTime() - 3 * DAY), detail: "Belum dihubungkan. Invoice tidak bisa dikirim via email sampai domain diverifikasi." },
];

const USERS: TenantUser[] = [
  { id: "us-1", name: "Indra Al Fauzan", email: "indra@indraalfauzan.com", role: "Tenant Owner", permissions: ["*"], active: true, lastActive: iso(NOW.getTime()) },
  { id: "us-2", name: "Dina Kartika", email: "dina@indraalfauzan.com", role: "Tenant Admin", permissions: ["booking", "jadwal", "penugasan", "editing", "folder", "inbox", "verifikasi"], active: true, lastActive: iso(NOW.getTime() - 50 * MIN) },
];

const PORTFOLIO: PortfolioCollection[] = (["Wisuda", "Prewedding", "Wedding", "Couple", "Family", "Personal", "Event", "Corporate"] as ServiceType[]).map((cat, i) => ({
  id: `pf-${i + 1}`, title: `${cat} — pilihan terbaik 2026`, category: cat, description: `Kumpulan karya ${cat.toLowerCase()} dari berbagai kota.`, photos: int(12, 48), cover: `cover-${cat.toLowerCase()}.jpg`, status: i < 6 ? "Published" : "Draft", order: i,
}));

const SETTINGS: Settings = {
  business: { name: "Indra Al Fauzan Photography", legalName: "CV Lensa Nusantara Kreatif", phone: "0812-0000-5521", email: "halo@indraalfauzan.com", address: "Jl. Margonda Raya No. 21, Depok, Jawa Barat", npwp: "[NPWP]", accent: "#1F5F5B", domain: "foto.indraalfauzan.com" },
  booking: { dpPercent: 50, reservationMinutes: 180, finalDueDays: 1, cancellation: "DP tidak dapat dikembalikan untuk pembatalan kurang dari 7 hari sebelum sesi.", reschedule: "Reschedule gratis satu kali bila disepakati paling lambat H-2.", minGapMin: 15, allowFullPayment: true },
  assignment: { mode: "recommend", travelBufferSameCityMin: 45, travelBufferOtherCityMin: 180, photographerIsEditor: true, acceptDeadlineHours: 12, escalateBeforeHours: 24, respectCoverage: true },
  payment: { methods: ["QRIS", "Virtual Account", "Transfer bank"], payoutSchedule: "Mingguan", earningRequiresDelivered: true, earningRequiresPaid: true, deliveryRequiresPaid: true, refundPolicy: "Refund diproses maksimal 7 hari kerja ke rekening asal.", payoutAccount: "Saldo payment gateway tenant" },
  website: { headline: "Abadikan momen penting Anda, di kota mana pun", subheadline: "Fotografer lokal untuk wisuda, prewedding, wedding dan keluarga — dari Medan sampai Jayapura.", about: "Kami bekerja dengan fotografer lokal terkurasi di setiap kota.", cta: "Pilih lokasi & jadwal", showPrices: true, policy: "Pembayaran DP 50% mengunci jadwal Anda." },
};

const NOTIFICATIONS: AppNotification[] = [
  ...RESERVATIONS.filter((r) => r.status === "late_payment").map((r, i) => ({ id: `nt-l${i}`, at: r.paidAt!, kind: "payment" as const, title: "Pembayaran masuk setelah reservasi kedaluwarsa", body: `${r.id} · ${r.customerName}`, href: "/keuangan/transaksi?view=rekonsiliasi", read: false })),
  ...MESSAGES.filter((m) => m.status === "failed").slice(0, 6).map((m, i) => ({ id: `nt-m${i}`, at: m.at, kind: "message" as const, title: `WhatsApp gagal: ${m.event}`, body: `${m.name} · ${m.error}`, href: "/komunikasi/gagal", read: i > 2 })),
  ...ASSIGNMENTS.filter((a) => a.status === "declined").map((a, i) => ({ id: `nt-a${i}`, at: a.respondBy, kind: "assignment" as const, title: "Penugasan ditolak freelancer", body: `${a.bookingId} · ${FREELANCERS.find((f) => f.id === a.freelancerId)!.name}`, href: `/booking?id=${a.bookingId}`, read: false })),
  ...TRANSACTIONS.filter((t) => t.status === "processing").slice(0, 8).map((t, i) => ({ id: `nt-p${i}`, at: t.at, kind: "payment" as const, title: "Bukti pelunasan perlu diverifikasi", body: `${t.bookingId} · transfer bank`, href: "/keuangan/verifikasi", read: i > 3 })),
  ...FOLDERS.filter((f) => f.status === "failed").map((f, i) => ({ id: `nt-f${i}`, at: f.lastSync, kind: "system" as const, title: "Folder Drive gagal dibuat", body: `${f.bookingId} · ${f.error}`, href: "/folder?status=failed", read: false })),
].sort((a, b) => b.at.localeCompare(a.at));

const AUDIT: AuditLog[] = BOOKINGS.filter((b) => b.reschedules.length).slice(0, 20).map<AuditLog>((b, i) => ({ id: `AU-${pad(i + 1, 5)}`, at: b.reschedules[0]!.at, actor: "Dina Kartika", entity: "Booking", entityId: b.id, action: "Reschedule sesi", before: b.reschedules[0]!.from.start, after: b.reschedules[0]!.to.start, result: "ok" as const }))
  .concat(BATCHES.map<AuditLog>((bt, i) => ({ id: `AU-B${i}`, at: bt.createdAt, actor: bt.createdBy, entity: "PayoutBatch", entityId: bt.id, action: "Batch payout dibuat", after: `${bt.items.length} freelancer`, result: bt.status === "partial" ? "partial" as const : "ok" as const })))
  .sort((a, b) => b.at.localeCompare(a.at));

export function createSeed(): DB {
  return {
    version: 1, reviews: [], regions: REGIONS, locations: [...LOCATIONS, ...CUSTOM_LOCATIONS], events: EVENTS, packages: PACKAGES, addOns: ADDONS, promos: PROMOS,
    customers: CUSTOMERS, freelancers: FREELANCERS, bookings: BOOKINGS, assignments: ASSIGNMENTS, folders: FOLDERS, files: [],
    transactions: TRANSACTIONS, reservations: RESERVATIONS, invoices: INVOICES, earnings: EARNINGS, batches: BATCHES, expenses: EXPENSES,
    messages: MESSAGES, conversations: CONVERSATIONS, automations: AUTOMATIONS, notifications: NOTIFICATIONS, audit: AUDIT,
    integrations: INTEGRATIONS, users: USERS, portfolio: PORTFOLIO, settings: SETTINGS,
  };
}
