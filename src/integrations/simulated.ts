"use client";
/**
 * Adapter integrasi SIMULASI. Belum ada kredensial Google / Meta / payment gateway,
 * jadi adapter ini TIDAK mengirim apa pun ke luar. Setiap hasil diberi awalan "sim_" dan
 * status integrasi tercatat "simulated". Ganti dengan adapter sungguhan di backend.
 */
import type { MessageLog } from "@/domain/types";

const rnd = () => Math.random();
const id = (p: string) => `${p}_${Math.random().toString(36).slice(2, 12)}`;

export const SIMULATED = true;

export const whatsapp = {
  /** Mengembalikan hasil pengiriman setelah jeda singkat. Nomor yang memang bermasalah tetap gagal. */
  send(msg: Pick<MessageLog, "phone" | "error">): Promise<{ ok: true; ref: string } | { ok: false; error: string }> {
    return new Promise((res) =>
      setTimeout(() => {
        if (msg.error === "Nomor tidak terdaftar di WhatsApp" || msg.error === "Penerima memblokir nomor bisnis") res({ ok: false, error: msg.error });
        else if (rnd() < 0.06) res({ ok: false, error: "Batas pengiriman per detik terlampaui" });
        else res({ ok: true, ref: `wamid.sim_${Math.random().toString(36).slice(2, 14)}` });
      }, 900 + rnd() * 900),
    );
  },
};

export const drive = {
  createFolder(): Promise<{ ok: true; driveId: string } | { ok: false; error: string }> {
    return new Promise((res) => setTimeout(() => (rnd() < 0.1 ? res({ ok: false, error: "Kuota API Drive terlampaui (simulasi)" }) : res({ ok: true, driveId: id("sim") })), 1100));
  },
  grant(): Promise<{ ok: boolean }> {
    return new Promise((res) => setTimeout(() => res({ ok: true }), 700));
  },
  sync(): Promise<{ ok: boolean }> {
    return new Promise((res) => setTimeout(() => res({ ok: true }), 800));
  },
};

export const gateway = {
  /** Payout per freelancer: sebagian bisa gagal (rekening belum terverifikasi). */
  disburse(item: { bankVerified: boolean }): Promise<{ ok: true; ref: string } | { ok: false; error: string }> {
    return new Promise((res) =>
      setTimeout(() => {
        if (!item.bankVerified) res({ ok: false, error: "Rekening belum terverifikasi" });
        else if (rnd() < 0.05) res({ ok: false, error: "Bank tujuan sedang gangguan, coba lagi" });
        else res({ ok: true, ref: id("disb_sim") });
      }, 600 + rnd() * 1400),
    );
  },
  test(): Promise<boolean> { return new Promise((r) => setTimeout(() => r(true), 900)); },
};

export const calendar = {
  upsert(): Promise<{ ok: true; eventId: string }> { return new Promise((r) => setTimeout(() => r({ ok: true, eventId: id("sim_cal") }), 500)); },
};
