import type { Booking, DB } from "@/domain/types";
import { acceptedPhotographer, bookingConflicts, outstanding, type Index } from "@/domain/rules";
import { ymdIn } from "@/lib/format";

export type ViewId = "all" | "new" | "today" | "tomorrow" | "unassigned" | "await_final" | "session_done" | "await_upload" | "queue" | "editing" | "editing_late" | "ready" | "delivered" | "folder" | "conflict" | "overdue" | "proof" | "priority" | "inactive";
/** 14 saved view utama sesuai spesifikasi + beberapa view pengecualian. */
export const VIEWS: { id: ViewId; label: string; tone?: "danger" | "warning" }[] = [
  { id: "all", label: "Semua booking" }, { id: "new", label: "Booking baru" }, { id: "today", label: "Sesi hari ini" }, { id: "tomorrow", label: "Sesi besok" },
  { id: "unassigned", label: "Belum ada freelancer", tone: "danger" }, { id: "await_final", label: "Perlu pelunasan", tone: "warning" }, { id: "session_done", label: "Sesi selesai" },
  { id: "await_upload", label: "Menunggu upload foto", tone: "warning" }, { id: "queue", label: "Antrean editing" }, { id: "editing", label: "Dalam editing" },
  { id: "editing_late", label: "Editing terlambat", tone: "danger" }, { id: "ready", label: "Siap dikirim", tone: "warning" }, { id: "delivered", label: "Selesai" },
  { id: "folder", label: "Folder bermasalah", tone: "danger" },
  { id: "conflict", label: "Konflik jadwal", tone: "danger" }, { id: "overdue", label: "Lewat tenggat pelunasan", tone: "danger" }, { id: "proof", label: "Bukti perlu dicek", tone: "warning" },
  { id: "priority", label: "Prioritas" }, { id: "inactive", label: "Dibatalkan / tidak hadir" },
];
const DAY = 86_400_000;

export function viewMatch(view: ViewId, b: Booking, db: DB, ix: Index, now: number): boolean {
  const tz = ix.region.get(ix.loc.get(b.locationId)!.regionId)!.tz;
  if (view === "inactive") return !!b.exception;
  if (b.exception) return false;
  const s = Date.parse(b.start);
  switch (view) {
    case "all": return true;
    case "new": return Date.parse(b.bookedAt) > now - 2 * DAY;
    case "today": return ymdIn(s, tz) === ymdIn(now, tz);
    case "tomorrow": return ymdIn(s, tz) === ymdIn(now + DAY, tz);
    case "unassigned": return b.status === "scheduled" && s > now && !acceptedPhotographer(ix, b.id);
    case "await_final": return outstanding(ix, b) > 0;
    case "session_done": return b.status === "session_done";
    case "await_upload": return (b.status === "session_done" || b.status === "in_session") && b.rawFiles === 0;
    case "queue": return b.status === "editing_queue";
    case "editing": return b.status === "editing";
    case "editing_late": return (b.status === "editing" || b.status === "editing_queue") && !!b.editingDue && Date.parse(b.editingDue) < now;
    case "ready": return b.status === "editing_done";
    case "delivered": return b.status === "delivered";
    case "folder": { const f = ix.folder.get(b.id); return !!f && f.status !== "ok"; }
    case "conflict": return b.status === "scheduled" && s > now && bookingConflicts(db, ix, b).length > 0;
    case "overdue": return outstanding(ix, b) > 0 && Date.parse(b.finalDue) < now;
    case "proof": return (ix.txByBooking.get(b.id) ?? []).some((t) => t.status === "processing");
    case "priority": return b.priority;
  }
}
