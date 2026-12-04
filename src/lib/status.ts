import type { WorkStatus, PaymentState, TxStatus, FolderStatus, MsgStatus, EarningStatus, AssignmentStatus, ProofStatus } from "@/domain/types";

export type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "refund";
export type Meta = { label: string; tone: Tone };

export const workMeta: Record<WorkStatus, Meta> = {
  scheduled: { label: "Terjadwal", tone: "neutral" },
  in_session: { label: "Sesi berlangsung", tone: "info" },
  session_done: { label: "Sesi selesai", tone: "info" },
  editing_queue: { label: "Antrean editing", tone: "warning" },
  editing: { label: "Dalam editing", tone: "warning" },
  editing_done: { label: "Editing selesai", tone: "success" },
  delivered: { label: "Foto dikirim", tone: "success" },
};
export const exceptionMeta = { cancelled: { label: "Dibatalkan", tone: "danger" }, no_show: { label: "Tidak hadir", tone: "danger" } } as const satisfies Record<string, Meta>;

export const paymentMeta: Record<PaymentState, Meta> = {
  dp: { label: "DP", tone: "warning" },
  paid: { label: "Lunas", tone: "success" },
  refund: { label: "Refund", tone: "refund" },
  dispute: { label: "Sengketa", tone: "danger" },
};
export const txMeta: Record<TxStatus, Meta> = {
  pending: { label: "Menunggu bayar", tone: "neutral" },
  processing: { label: "Menunggu verifikasi", tone: "warning" },
  success: { label: "Berhasil", tone: "success" },
  failed: { label: "Gagal", tone: "danger" },
  expired: { label: "Kedaluwarsa", tone: "neutral" },
  refunded: { label: "Refund", tone: "refund" },
};
export const proofMeta: Record<ProofStatus, Meta> = {
  none: { label: "Tanpa bukti", tone: "neutral" },
  uploaded: { label: "Perlu dicek", tone: "warning" },
  accepted: { label: "Diterima", tone: "success" },
  rejected: { label: "Ditolak", tone: "danger" },
};
export const folderMeta: Record<FolderStatus, Meta> = {
  ok: { label: "Siap", tone: "success" },
  pending: { label: "Sedang dibuat", tone: "info" },
  failed: { label: "Gagal dibuat", tone: "danger" },
  permission: { label: "Masalah akses", tone: "warning" },
  sync_stale: { label: "Belum sinkron", tone: "warning" },
};
export const msgMeta: Record<MsgStatus, Meta> = {
  queued: { label: "Antre", tone: "neutral" },
  sent: { label: "Terkirim", tone: "info" },
  delivered: { label: "Diterima", tone: "success" },
  read: { label: "Dibaca", tone: "success" },
  failed: { label: "Gagal", tone: "danger" },
};
export const earningMeta: Record<EarningStatus, Meta> = {
  pending: { label: "Belum memenuhi syarat", tone: "neutral" },
  eligible: { label: "Siap dibayar", tone: "info" },
  in_batch: { label: "Diproses", tone: "warning" },
  paid: { label: "Dibayar", tone: "success" },
  failed: { label: "Payout gagal", tone: "danger" },
};
export const assignMeta: Record<AssignmentStatus, Meta> = {
  offered: { label: "Menunggu diterima", tone: "warning" },
  accepted: { label: "Diterima", tone: "success" },
  declined: { label: "Ditolak", tone: "danger" },
  cancelled: { label: "Dibatalkan", tone: "neutral" },
};
