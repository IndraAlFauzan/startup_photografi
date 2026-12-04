import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** 1500000 → "Rp1.500.000" */
export function rupiah(n: number) {
  return "Rp" + Math.round(n).toLocaleString("id-ID");
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter((p) => /[A-Za-z]/.test(p))
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
