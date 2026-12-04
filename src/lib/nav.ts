import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard, Bell, Siren, CalendarRange, CalendarDays, Ticket, Clock4, FolderKanban, Wand2, FolderOpen, Send, Users, UserRoundCog, Handshake,
  Inbox, MapPinned, Gauge, Zap, History, MessageSquareWarning, ArrowLeftRight, ShieldCheck, FileText, Wallet, Receipt, Banknote, MapPin, Package,
  PackagePlus, BadgePercent, Images, Globe, Map, TrendingUp, Users2, Earth, Timer, PieChart, Building2, CalendarCog, CreditCard, Plug, KeyRound,
  ScrollText, Workflow,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; badge?: string; desc?: string };
export type NavGroup = { title: string; items: NavItem[] };

export const NAV: NavGroup[] = [
  { title: "Workspace", items: [
    { href: "/", label: "Overview", icon: LayoutDashboard, desc: "Ringkasan operasional hari ini" },
    { href: "/notifikasi", label: "Notifikasi", icon: Bell, badge: "notif" },
    { href: "/action-center", label: "Action Center", icon: Siren, badge: "action" },
  ] },
  { title: "Booking & Jadwal", items: [
    { href: "/booking", label: "Semua Booking", icon: CalendarRange },
    { href: "/jadwal", label: "Jadwal Sesi", icon: CalendarDays },
    { href: "/event", label: "Event", icon: Ticket },
    { href: "/sesi", label: "Session Management", icon: Clock4, badge: "conflict" },
  ] },
  { title: "Foto & Proyek", items: [
    { href: "/proyek", label: "Proyek Foto", icon: FolderKanban },
    { href: "/editing", label: "Antrean Editing", icon: Wand2, badge: "editingLate" },
    { href: "/folder", label: "Folder Foto", icon: FolderOpen, badge: "folder" },
    { href: "/pengiriman", label: "Pengiriman Foto", icon: Send },
  ] },
  { title: "Pelanggan & Tim", items: [
    { href: "/pelanggan", label: "Pelanggan", icon: Users },
    { href: "/freelancer", label: "Freelancer", icon: UserRoundCog },
    { href: "/penugasan", label: "Penugasan", icon: Handshake, badge: "unassigned" },
    { href: "/inbox", label: "Customer Inbox", icon: Inbox, badge: "inbox" },
    { href: "/ketersediaan", label: "Wilayah & Ketersediaan", icon: MapPinned },
    { href: "/workload", label: "Workload", icon: Gauge },
  ] },
  { title: "Komunikasi", items: [
    { href: "/komunikasi/otomatisasi", label: "Otomatisasi WhatsApp", icon: Zap },
    { href: "/komunikasi/riwayat", label: "Riwayat Pesan", icon: History },
    { href: "/komunikasi/gagal", label: "Pesan Gagal", icon: MessageSquareWarning, badge: "msgFailed" },
  ] },
  { title: "Keuangan", items: [
    { href: "/keuangan/transaksi", label: "Transaksi", icon: ArrowLeftRight },
    { href: "/keuangan/verifikasi", label: "Verifikasi Pembayaran", icon: ShieldCheck, badge: "verify" },
    { href: "/keuangan/invoice", label: "Invoice", icon: FileText },
    { href: "/keuangan/honor", label: "Honor Freelancer", icon: Wallet },
    { href: "/keuangan/pengeluaran", label: "Pengeluaran", icon: Receipt },
    { href: "/keuangan/payout", label: "Batch Payout", icon: Banknote },
  ] },
  { title: "Katalog & Lokasi", items: [
    { href: "/katalog/lokasi", label: "Lokasi", icon: MapPin },
    { href: "/katalog/paket", label: "Paket", icon: Package },
    { href: "/katalog/addon", label: "Add-on", icon: PackagePlus },
    { href: "/katalog/promo", label: "Promo", icon: BadgePercent },
    { href: "/katalog/portfolio", label: "Portfolio", icon: Images },
    { href: "/katalog/website", label: "Website", icon: Globe },
    { href: "/katalog/wilayah", label: "Wilayah Operasional", icon: Map },
  ] },
  { title: "Laporan", items: [
    { href: "/laporan/bisnis", label: "Performa Bisnis", icon: TrendingUp },
    { href: "/laporan/kapasitas", label: "Kapasitas Tim", icon: Users2 },
    { href: "/laporan/wilayah", label: "Performa Wilayah", icon: Earth },
    { href: "/laporan/delivery", label: "Ketepatan Delivery", icon: Timer },
    { href: "/laporan/keuangan", label: "Laporan Keuangan", icon: PieChart },
  ] },
  { title: "Pengaturan", items: [
    { href: "/pengaturan/profil", label: "Profil Bisnis", icon: Building2 },
    { href: "/pengaturan/booking", label: "Aturan Booking", icon: CalendarCog },
    { href: "/pengaturan/penugasan", label: "Aturan Penugasan", icon: Workflow },
    { href: "/pengaturan/pembayaran", label: "Pembayaran", icon: CreditCard },
    { href: "/pengaturan/integrasi", label: "Integrasi", icon: Plug },
    { href: "/pengaturan/pengguna", label: "Pengguna & Hak Akses", icon: KeyRound },
    { href: "/pengaturan/log", label: "Log Aktivitas", icon: ScrollText },
  ] },
];

export const ALL_NAV = NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title })));
export const isActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));
