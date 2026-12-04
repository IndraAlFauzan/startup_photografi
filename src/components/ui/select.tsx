"use client";
/** Select = Combobox tunggal (satu standar dropdown untuk semua halaman). */
import { Combobox, type ComboOption } from "./combobox";
export type Option = ComboOption;
export function Select({ value, onValueChange, options, placeholder, className, id, "aria-label": ariaLabel, size, disabled }: {
  value?: string; onValueChange: (v: string) => void; options: ComboOption[]; placeholder?: string; className?: string; id?: string; "aria-label"?: string; size?: "sm" | "md"; disabled?: boolean;
}) {
  return <Combobox value={value} onChange={onValueChange} options={options} placeholder={placeholder} className={className} id={id} aria-label={ariaLabel} size={size} disabled={disabled} />;
}
