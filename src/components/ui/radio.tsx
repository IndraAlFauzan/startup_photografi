"use client";
import * as R from "@radix-ui/react-radio-group";
import { cn } from "@/lib/utils";
export function RadioGroup({ className, ...p }: R.RadioGroupProps) { return <R.Root className={cn("flex flex-col gap-2", className)} {...p} />; }
export function RadioItem({ value, label, hint }: { value: string; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-2 text-sm">
      <R.Item value={value} className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border border-line-strong bg-surface data-[state=checked]:border-accent"><R.Indicator className="size-2 rounded-full bg-accent" /></R.Item>
      <span>{label}{hint ? <span className="block text-xs text-ink-muted">{hint}</span> : null}</span>
    </label>
  );
}
