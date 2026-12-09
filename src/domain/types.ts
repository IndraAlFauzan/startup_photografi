/**
 * Model domain Admin Tenant. Semua relasi memakai ID, bukan nama.
 * Waktu disimpan sebagai ISO UTC (absolut); jam lokal ditampilkan sesuai zona waktu lokasi.
 */

export type TZ = "Asia/Jakarta" | "Asia/Makassar" | "Asia/Jayapura";
export const TZ_LABEL: Record<TZ, string> = { "Asia/Jakarta": "WIB", "Asia/Makassar": "WITA", "Asia/Jayapura": "WIT" };

export type Region = { id: string; province: string; city: string; tz: TZ; active: boolean; kind?: "Kota" | "Kabupaten" | "Kota Adm." };
/** "Kota Depok", "Kab. Sleman", "Jakarta Selatan" */
export const regionLabel = (r: Pick<Region, "city" | "kind">) => (r.kind === "Kabupaten" ? `Kab. ${r.city}` : r.kind === "Kota" ? `Kota ${r.city}` : r.city);

export type LocationType = "Kampus" | "Gedung wisuda" | "Venue pernikahan" | "Taman" | "Pantai" | "Outdoor" | "Studio mitra" | "Gedung kantor" | "Lokasi pelanggan";
/** Lokasi "pilihan pelanggan" per kota: alamat diisi pelanggan saat booking, harga mengikuti kota. */
export const CUSTOM_LOC_TYPE: LocationType = "Lokasi pelanggan";
export type Location = {
  id: string;
  name: string;
  regionId: string;
  type: LocationType;
  address: string;
  meetingPoint: string;
  access: string;
  capacityPerSlot: number; // sesi paralel maksimum
  openHour: number;
  closeHour: number;
  active: boolean;
};

export type ServiceType = "Wisuda" | "Prewedding" | "Wedding" | "Couple" | "Family" | "Personal" | "Event" | "Corporate";

export type Package = {
  id: string;
  name: string;
  service: ServiceType;
  description: string;
  durationMin: number;
  photographers: number;
  photos: number;
  edited: number;
  etaDays: number; // estimasi penyelesaian editing (hari)
  facilities: string[];
  addOnIds: string[];
  eventId?: string;
  active: boolean;
  /** Harga & durasi per lokasi (PackageLocation). */
  locations: { locationId: string; price: number; durationMin?: number; active: boolean }[];
  availableFrom?: string;
  availableTo?: string;
};

export type AddOn = { id: string; name: string; price: number; packageIds: string[]; locationIds: string[]; active: boolean };

export type Promo = {
  id: string; code: string; type: "percent" | "amount"; value: number; start: string; end: string;
  limit: number; used: number; minTotal: number; locationIds: string[]; packageIds: string[]; eventId?: string; active: boolean;
};

export type EventStatus = "Draft" | "Dibuka" | "Berlangsung" | "Selesai";
export type PhotoEvent = { id: string; name: string; type: string; locationId: string; start: string; end: string; capacityPerDay: number; packageIds: string[]; status: EventStatus };

export type Customer = { id: string; name: string; phone: string; email: string; regionId: string; tags: string[]; notes: string; createdAt: string; possibleDuplicateOf?: string };

export type Skill = ServiceType;
export type Freelancer = {
  id: string;
  name: string;
  phone: string;
  email: string;
  regionId: string; // domisili
  coverage: string[]; // regionIds
  skills: Skill[];
  canEdit: boolean;
  rate: number; // tarif dasar per sesi (foto + editing default)
  maxSessionsPerDay: number;
  maxEditing: number; // proyek editing paralel
  bank: { name: string; last4: string; holder: string; verified: boolean };
  active: boolean;
  onTimeRate: number; // 0..1
  joinedAt: string;
  /** hari libur rutin (0=Minggu) */
  offDays: number[];
  /** Tanggal (YYYY-MM-DD, waktu lokal) yang diblokir freelancer lewat portal. */
  blockedDates?: string[];
};

/** Status pekerjaan (progres) — terpisah dari pembayaran. */
export type WorkStatus = "scheduled" | "in_session" | "session_done" | "editing_queue" | "editing" | "editing_done" | "delivered";
export type Exception = "cancelled" | "no_show" | null;
export type PaymentState = "dp" | "paid" | "refund" | "dispute";

export type PriceSnapshot = { base: number; addOns: { id: string; name: string; price: number }[]; discount: number; promoCode?: string; total: number; dp: number; dpPercent: number };

export type Reschedule = { at: string; by: string; from: { start: string; end: string }; to: { start: string; end: string } };
export type Note = { id: string; at: string; by: string; text: string };

export type Booking = {
  id: string; // BK-8401
  customerId: string;
  packageId: string;
  locationId: string;
  eventId?: string;
  bookedAt: string; // timestamp pemesanan — tidak berubah saat reschedule
  start: string; // sesi, UTC
  end: string;
  durationMin: number; // snapshot
  price: PriceSnapshot; // snapshot
  status: WorkStatus;
  exception: Exception;
  payment: PaymentState;
  finalDue: string; // tenggat pelunasan (H-1)
  editingDue?: string;
  deliveredAt?: string;
  priority: boolean;
  tags: string[];
  notes: Note[];
  reschedules: Reschedule[];
  trackingToken: string;
  /** Alamat sesi yang diketik pelanggan (untuk lokasi pilihan pelanggan). */
  customAddress?: string;
  trackingRevoked: boolean;
  rawFiles: number;
  editedFiles: number;
  version: number;
};

export type AssignmentRole = "photographer" | "editor";
export type AssignmentStatus = "offered" | "accepted" | "declined" | "cancelled";
export type Assignment = {
  id: string; bookingId: string; freelancerId: string; role: AssignmentRole; status: AssignmentStatus;
  fee: number; // snapshot tarif saat dikonfirmasi
  createdAt: string; respondBy: string; source: "auto" | "manual";
  respondedAt?: string; declineReason?: string;
};

export type FolderStatus = "ok" | "pending" | "failed" | "permission" | "sync_stale";
export type Folder = {
  bookingId: string;
  driveId: string; // ID teknis (simulasi)
  path: string;
  status: FolderStatus;
  error?: string;
  counts: { payment: number; customer: number; raw: number; edited: number };
  lastSync: string;
  shared: { customer: boolean; freelancerIds: string[] };
};
export type FileMeta = { id: string; bookingId: string; sub: keyof Folder["counts"]; name: string; size: number; at: string; by: string };

export type TxKind = "DP" | "FINAL" | "FULL";
export type TxMethod = "QRIS" | "Virtual Account" | "Transfer bank" | "Manual";
export type TxStatus = "pending" | "processing" | "success" | "failed" | "expired" | "refunded";
export type ProofStatus = "none" | "uploaded" | "accepted" | "rejected";
export type Transaction = {
  id: string; bookingId: string; kind: TxKind; method: TxMethod; amount: number; at: string; status: TxStatus;
  gatewayRef?: string; proof: { status: ProofStatus; file?: string; note?: string };
  manual: boolean; // perlu verifikasi manual (tanpa webhook)
};

export type Reservation = {
  id: string; customerName: string; phone: string; packageId: string; locationId: string; start: string; end: string; createdAt: string; expiresAt: string;
  status: "pending" | "expired" | "late_payment" | "paid"; amount: number; paidAt?: string;
  // Diisi oleh website booking publik
  email?: string; eventId?: string; addOnIds?: string[]; price?: PriceSnapshot; payFull?: boolean; note?: string; method?: TxMethod; bookingId?: string; source?: "website" | "admin";
  /** Token acak untuk halaman pembayaran — ID reservasi berurutan tidak dipakai sebagai akses. */
  payToken?: string;
  customAddress?: string;
};

/** Ulasan dari pelanggan lewat halaman tracking; tampil di website setelah disetujui admin. */
export type Review = { id: string; bookingId: string; customerId: string; rating: number; text: string; at: string; status: "pending" | "approved" | "hidden"; reply?: string };

export type Invoice = { id: string; bookingId: string; issuedAt: string; dueAt: string; sentVia: ("WhatsApp" | "Email")[] };

export type EarningStatus = "pending" | "eligible" | "in_batch" | "paid" | "failed";
export type Earning = { id: string; bookingId: string; freelancerId: string; assignmentId: string; kind: "Sesi + editing" | "Sesi" | "Editing (alih)"; amount: number; adjustment: number; adjustmentNote?: string; status: EarningStatus; batchId?: string };

export type PayoutItemStatus = "processing" | "paid" | "failed";
export type PayoutBatch = {
  id: string; createdAt: string; createdBy: string; status: "processing" | "completed" | "partial";
  items: { freelancerId: string; earningIds: string[]; total: number; fee: number; status: PayoutItemStatus; ref: string; reason?: string }[];
};

export type ExpenseCategory = "Transportasi" | "Biaya lokasi" | "Peralatan" | "Akomodasi" | "Freelancer tambahan" | "Operasional lainnya";
export type Expense = { id: string; date: string; category: ExpenseCategory; amount: number; locationId?: string; eventId?: string; bookingId?: string; note: string; proof?: string; status: "Draft" | "Disetujui" };

export type MsgStatus = "queued" | "sent" | "delivered" | "read" | "failed";
export type MessageLog = {
  id: string; bookingId?: string; recipient: "customer" | "freelancer"; recipientId: string; name: string; phone: string;
  event: string; at: string; status: MsgStatus; attempts: number; error?: string; providerRef?: string; idempotencyKey: string; body: string;
};

export type ConvStatus = "unread" | "needs_reply" | "handled";
export type ChatMessage = { id: string; from: "customer" | "admin" | "system"; text: string; at: string; status?: MsgStatus };
export type Conversation = { id: string; customerId: string; bookingIds: string[]; status: ConvStatus; lastAt: string; messages: ChatMessage[]; internalNotes: Note[] };

export type AutomationAudience = "customer" | "freelancer";
export type AutomationRule = { id: string; event: string; label: string; audience: AutomationAudience; enabled: boolean; template: string; body: string; delay?: string };

export type AppNotification = { id: string; at: string; kind: "booking" | "payment" | "assignment" | "editing" | "message" | "system"; title: string; body: string; href: string; read: boolean };

export type AuditLog = { id: string; at: string; actor: string; entity: string; entityId: string; action: string; before?: string; after?: string; result: "ok" | "partial" | "failed"; ref?: string };

export type IntegrationKey = "drive" | "calendar" | "whatsapp" | "gateway" | "email";
export type Integration = { key: IntegrationKey; name: string; status: "simulated" | "connected" | "error" | "disconnected"; account?: string; lastSync: string; error?: string; detail: string };

export type UserRole = "Tenant Owner" | "Tenant Admin";
export type TenantUser = { id: string; name: string; email: string; role: UserRole; permissions: string[]; active: boolean; lastActive: string };

export type PortfolioCollection = { id: string; title: string; category: ServiceType; description: string; photos: number; cover: string; status: "Draft" | "Published"; order: number; regionId?: string };

export type Settings = {
  business: { name: string; legalName: string; phone: string; email: string; address: string; npwp: string; accent: string; domain: string };
  booking: { dpPercent: number; reservationMinutes: number; finalDueDays: number; cancellation: string; reschedule: string; minGapMin: number; allowFullPayment: boolean };
  assignment: { mode: "auto" | "recommend"; travelBufferSameCityMin: number; travelBufferOtherCityMin: number; photographerIsEditor: boolean; acceptDeadlineHours: number; escalateBeforeHours: number; respectCoverage: boolean };
  payment: { methods: TxMethod[]; payoutSchedule: "Mingguan" | "Dua mingguan" | "Bulanan"; earningRequiresDelivered: boolean; earningRequiresPaid: boolean; deliveryRequiresPaid: boolean; refundPolicy: string; payoutAccount: string };
  website: { headline: string; subheadline: string; about: string; cta: string; showPrices: boolean; policy: string };
};

export type DB = {
  version: number;
  reviews?: Review[];
  regions: Region[];
  locations: Location[];
  events: PhotoEvent[];
  packages: Package[];
  addOns: AddOn[];
  promos: Promo[];
  customers: Customer[];
  freelancers: Freelancer[];
  bookings: Booking[];
  assignments: Assignment[];
  folders: Folder[];
  files: FileMeta[];
  transactions: Transaction[];
  reservations: Reservation[];
  invoices: Invoice[];
  earnings: Earning[];
  batches: PayoutBatch[];
  expenses: Expense[];
  messages: MessageLog[];
  conversations: Conversation[];
  automations: AutomationRule[];
  notifications: AppNotification[];
  audit: AuditLog[];
  integrations: Integration[];
  users: TenantUser[];
  portfolio: PortfolioCollection[];
  settings: Settings;
};
