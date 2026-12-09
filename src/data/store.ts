"use client";
/**
 * Store di browser (lapisan data simulasi). Semua halaman membaca dari sini lewat useDB(),
 * dan semua perubahan lewat fungsi di actions.ts. Saat backend NestJS siap, ganti modul ini
 * dengan klien API yang mengembalikan bentuk data yang sama — komponen tidak perlu berubah.
 */
import * as React from "react";
import type { DB } from "@/domain/types";
import { buildIndex, type Index } from "@/domain/rules";
import { createSeed, NOW } from "./seed";

let db: DB = createSeed();
let ix: Index = buildIndex(db);
let version = 1;
const listeners = new Set<() => void>();

/** Waktu simulasi berjalan maju dari "sekarang" tetap di seed, agar data konsisten tetapi tetap hidup. */
const bootReal = Date.now();
export const now = () => NOW.getTime() + (Date.now() - bootReal);

export function getDB() { return db; }
export function getIndex() { return ix; }

export function commit() {
  version++;
  db.version = version;
  ix = buildIndex(db);
  listeners.forEach((l) => l());
  schedulePersist();
}

export function resetSimulation() {
  db = createSeed();
  commit();
}

// ---- Persistensi lokal (IndexedDB) agar perubahan simulasi bertahan setelah refresh ----
/** Melengkapi data tersimpan dari versi lama dengan katalog baru tanpa menghapus transaksi pengguna. */
function migrate(saved: DB, fresh: DB) {
  const locIds = new Set(saved.locations.map((l) => l.id));
  fresh.locations.forEach((l) => { if (!locIds.has(l.id)) saved.locations.push(structuredClone(l)); });
  saved.packages.forEach((p) => {
    const f = fresh.packages.find((x) => x.id === p.id); if (!f) return;
    f.locations.forEach((fl) => { if (!p.locations.some((x) => x.locationId === fl.locationId) && !locIds.has(fl.locationId)) p.locations.push({ ...fl }); });
    if (/^.+: \d+ file foto, \d+ foto edit, durasi \d+ menit\.$/.test(p.description)) { p.description = f.description; p.facilities = [...f.facilities]; }
  });
  const promoIds = new Set(saved.promos.map((x) => x.id));
  fresh.promos.forEach((x) => { if (!promoIds.has(x.id)) saved.promos.push(structuredClone(x)); });
  saved.reviews ??= [];
  saved.regions.forEach((r) => { const f = fresh.regions.find((x) => x.id === r.id); if (f && !r.kind) r.kind = f.kind; });
}

const IDB = "photo-ops-sim", STORE = "kv", KEY = "db-v1";
function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => { const r = indexedDB.open(IDB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
let persistTimer: ReturnType<typeof setTimeout> | null = null;
function schedulePersist() {
  if (typeof indexedDB === "undefined") return;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(async () => { try { const d = await idb(); d.transaction(STORE, "readwrite").objectStore(STORE).put(db, KEY); } catch { /* penyimpanan lokal opsional */ } }, 800);
}
let hydrated = false;
/** Muat data simulasi tersimpan (jika ada). Dipanggil sekali saat aplikasi dibuka. */
export async function hydrate() {
  if (hydrated || typeof indexedDB === "undefined") return;
  hydrated = true;
  try {
    const d = await idb();
    const saved = await new Promise<DB | undefined>((res) => { const r = d.transaction(STORE).objectStore(STORE).get(KEY); r.onsuccess = () => res(r.result as DB | undefined); r.onerror = () => res(undefined); });
    if (saved && Array.isArray(saved.bookings)) { migrate(saved, db); db = saved; version = Math.max(version, saved.version) + 1; ix = buildIndex(db); listeners.forEach((l) => l()); }
  } catch { /* abaikan */ }
}

const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
const getVersion = () => version;

export function useDB() {
  const v = React.useSyncExternalStore(subscribe, getVersion, getVersion);
  return { db, ix, v };
}

/** Hitung data turunan sekali per versi store. */
export function useDerived<T>(fn: (db: DB, ix: Index) => T, deps: unknown[] = []): T {
  const { v } = useDB();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return React.useMemo(() => fn(db, ix), [v, ...deps]);
}

/** Satu "tick" waktu agar countdown & status realtime ikut bergerak. */
export function useNow(intervalMs = 30_000) {
  const [t, setT] = React.useState(now);
  React.useEffect(() => { const id = setInterval(() => setT(now()), intervalMs); return () => clearInterval(id); }, [intervalMs]);
  return t;
}
