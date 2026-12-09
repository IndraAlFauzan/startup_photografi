"use client";
import * as React from "react";

/** Kota pilihan pengunjung, diingat di seluruh website (beranda, paket, booking). */
const KEY = "site-city";
const listeners = new Set<() => void>();
const read = () => { try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; } };
export function setSiteCity(id: string) {
  try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch { /* penyimpanan opsional */ }
  listeners.forEach((l) => l());
}
export function useSiteCity(): [string, (id: string) => void] {
  const v = React.useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, read, () => "");
  return [v, setSiteCity];
}
