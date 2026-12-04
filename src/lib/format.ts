import type { TZ } from "@/domain/types";
import { TZ_LABEL } from "@/domain/types";

export const rupiah = (n: number) => (n < 0 ? "−Rp" : "Rp") + Math.abs(Math.round(n)).toLocaleString("id-ID");
export const num = (n: number) => n.toLocaleString("id-ID");
export const pct = (n: number, d = 0) => `${(n * 100).toLocaleString("id-ID", { maximumFractionDigits: d })}%`;

const f = (tz: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { timeZone: tz, ...o });
const cache = new Map<string, Intl.DateTimeFormat>();
const fmt = (tz: string, key: string, o: Intl.DateTimeFormatOptions) => { const k = tz + key; let x = cache.get(k); if (!x) { x = f(tz, o); cache.set(k, x); } return x; };
const ms = (v: string | number) => (typeof v === "number" ? v : Date.parse(v));

/** "Kam, 3 Des" di zona lokasi */
export const dayLabel = (v: string | number, tz: string) => fmt(tz, "d", { weekday: "short", day: "numeric", month: "short" }).format(ms(v));
export const dateLabel = (v: string | number, tz = "Asia/Jakarta") => fmt(tz, "D", { day: "numeric", month: "short", year: "numeric" }).format(ms(v));
export const timeLabel = (v: string | number, tz: string) => fmt(tz, "t", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(ms(v)).replace(":", ".");
export const dateTime = (v: string | number, tz = "Asia/Jakarta") => `${dayLabel(v, tz)} ${timeLabel(v, tz)}`;
/** "09.00–10.00 WITA" */
export const sessionRange = (s: string, e: string, tz: TZ) => `${timeLabel(s, tz)}–${timeLabel(e, tz)} ${TZ_LABEL[tz]}`;
export const ymdIn = (v: string | number, tz: string) => { const k = "ymd" + tz; let x = cache.get(k); if (!x) { x = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }); cache.set(k, x); } return x.format(ms(v)); };

export function relative(v: string | number, now: number) {
  const d = ms(v) - now;
  const a = Math.abs(d);
  const m = Math.round(a / 60000);
  const s = m < 60 ? `${m} mnt` : m < 1440 ? `${Math.round(m / 60)} jam` : `${Math.round(m / 1440)} hari`;
  return d >= 0 ? `${s} lagi` : `${s} lalu`;
}
