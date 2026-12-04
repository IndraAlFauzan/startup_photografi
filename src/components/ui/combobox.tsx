"use client";
/**
 * Standar dropdown tunggal untuk seluruh aplikasi:
 * chevron sama, tanda centang untuk item terpilih, lapisan melayang (Popover), navigasi keyboard (cmdk),
 * Esc menutup, kolom pencarian otomatis untuk daftar > 7, opsi nonaktif menampilkan alasannya.
 */
import * as React from "react";
import { Command } from "cmdk";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { cn } from "@/lib/utils";

export type ComboOption = { value: string; label: string; hint?: React.ReactNode; group?: string; disabled?: string | false; keywords?: string };

type Base = {
  options: ComboOption[]; placeholder?: string; label?: string; className?: string; contentClassName?: string; id?: string;
  searchPlaceholder?: string; size?: "sm" | "md"; renderOption?: (o: ComboOption) => React.ReactNode; empty?: string; disabled?: boolean;
  "aria-label"?: string; "aria-describedby"?: string; "aria-invalid"?: boolean; align?: "start" | "end";
};
type Single = Base & { multiple?: false; value: string | undefined; onChange: (v: string) => void; clearable?: boolean };
type Multi = Base & { multiple: true; value: string[]; onChange: (v: string[]) => void; clearable?: boolean };

export function Combobox(props: Single | Multi) {
  const { options, placeholder = "Pilih…", label, className, contentClassName, size = "md", renderOption, empty = "Tidak ada hasil", disabled, align = "start" } = props;
  const [open, setOpen] = React.useState(false);
  const selected = props.multiple ? props.value : props.value ? [props.value] : [];
  const searchable = options.length > 7;
  const shown = selected.length === 0 ? null : props.multiple ? (selected.length === 1 ? options.find((o) => o.value === selected[0])?.label : `${selected.length} dipilih`) : options.find((o) => o.value === selected[0])?.label;
  const groups = Array.from(new Set(options.map((o) => o.group ?? "")));
  const toggle = (v: string) => {
    if (props.multiple) props.onChange(props.value.includes(v) ? props.value.filter((x) => x !== v) : [...props.value, v]);
    else { props.onChange(v); setOpen(false); }
  };
  const active = selected.length > 0;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={disabled}>
        <button
          type="button"
          id={props.id}
          aria-label={props["aria-label"] ?? label}
          aria-describedby={props["aria-describedby"]}
          aria-invalid={props["aria-invalid"]}
          aria-haspopup="listbox"
          aria-expanded={open}
          className={cn(
            "inline-flex min-w-0 items-center gap-1.5 rounded-md border bg-surface pl-2.5 pr-2 text-left text-sm shadow-button outline-none transition-colors duration-instant hover:border-ink-subtle focus-visible:border-accent focus-visible:shadow-[0_0_0_3px_var(--accent-soft)] disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-danger-fg",
            size === "sm" ? "h-control-sm text-xs" : "h-control-md",
            label && active ? "border-accent/40 bg-accent-soft text-ink" : "border-line-strong",
            className,
          )}
        >
          {label ? <span className={cn("shrink-0", active ? "text-ink-muted" : "text-ink-muted")}>{label}{active ? ":" : ""}</span> : null}
          <span className={cn("min-w-0 flex-1 truncate", !shown && !label && "text-ink-subtle", active && label && "font-medium")}>{shown ?? (label ? "" : placeholder)}</span>
          {props.clearable && active ? (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Hapus pilihan"
              onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); if (props.multiple) props.onChange([]); else props.onChange(""); }}
              className="grid size-4 place-items-center rounded-xs text-ink-subtle hover:bg-sunken hover:text-ink"
            >
              <X className="size-3" />
            </span>
          ) : null}
          <ChevronDown className={cn("size-3.5 shrink-0 text-ink-subtle transition-transform duration-fast", open && "rotate-180")} aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align={align} className={cn("w-[var(--radix-popover-trigger-width)] min-w-[240px] max-w-[min(420px,calc(100vw-16px))] p-0", contentClassName)}>
        <Command loop className="flex max-h-[min(380px,var(--radix-popover-content-available-height))] flex-col" filter={(value, search, keywords) => ((value + " " + (keywords ?? []).join(" ")).toLowerCase().includes(search.toLowerCase()) ? 1 : 0)}>
          {searchable ? (
            <div className="flex items-center gap-2 border-b border-line px-2.5">
              <Search className="size-3.5 text-ink-subtle" aria-hidden />
              <Command.Input autoFocus placeholder={props.searchPlaceholder ?? "Cari…"} className="h-control-md flex-1 bg-transparent text-sm outline-none placeholder:text-ink-subtle" />
            </div>
          ) : null}
          <Command.List className="overflow-y-auto p-1">
            <Command.Empty className="px-2 py-6 text-center text-sm text-ink-muted">{empty}</Command.Empty>
            {groups.map((g) => (
              <Command.Group key={g || "_"} heading={g || undefined} className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-2xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-ink-subtle">
                {options.filter((o) => (o.group ?? "") === g).map((o) => {
                  const isSel = selected.includes(o.value);
                  return (
                    <Command.Item
                      key={o.value}
                      value={o.value + " " + o.label}
                      keywords={o.keywords ? [o.keywords] : undefined}
                      disabled={!!o.disabled}
                      onSelect={() => toggle(o.value)}
                      aria-selected={isSel}
                      className="group flex min-h-control-md cursor-pointer select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[disabled=true]:cursor-not-allowed data-[selected=true]:bg-sunken"
                    >
                      {props.multiple ? (
                        <span className={cn("grid size-3.5 shrink-0 place-items-center rounded-xs border", isSel ? "border-accent bg-accent text-accent-on" : "border-line-strong")}>{isSel ? <Check className="size-2.5" strokeWidth={3} /> : null}</span>
                      ) : null}
                      <span className={cn("min-w-0 flex-1", o.disabled && "text-ink-subtle")}>
                        {renderOption ? renderOption(o) : <span className="block truncate">{o.label}</span>}
                        {o.disabled ? <span className="block truncate text-xs text-ink-subtle">{o.disabled}</span> : null}
                      </span>
                      {o.hint && !o.disabled ? <span className="shrink-0 text-xs text-ink-subtle">{o.hint}</span> : null}
                      {!props.multiple ? <Check className={cn("size-3.5 shrink-0 text-accent", isSel ? "opacity-100" : "opacity-0")} aria-hidden /> : null}
                    </Command.Item>
                  );
                })}
              </Command.Group>
            ))}
          </Command.List>
          {props.multiple && selected.length ? (
            <div className="flex items-center justify-between border-t border-line px-2.5 py-1.5 text-xs text-ink-muted">
              <span>{selected.length} dipilih</span>
              <button type="button" className="font-medium text-ink hover:underline" onClick={() => (props as Multi).onChange([])}>Hapus pilihan</button>
            </div>
          ) : null}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
