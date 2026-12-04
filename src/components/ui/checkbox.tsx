"use client";
import * as React from "react";
import * as C from "@radix-ui/react-checkbox";
import * as Sw from "@radix-ui/react-switch";
import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

export function Checkbox({ className, ...props }: C.CheckboxProps) {
  return (
    <C.Root
      className={cn(
        "grid size-4 shrink-0 place-items-center rounded-xs border border-line-strong bg-surface text-accent-on transition-colors duration-fast hover:border-ink-subtle disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-accent data-[state=indeterminate]:border-accent data-[state=checked]:bg-accent data-[state=indeterminate]:bg-accent",
        className,
      )}
      {...props}
    >
      <C.Indicator>{props.checked === "indeterminate" ? <Minus className="size-3" strokeWidth={3} /> : <Check className="size-3" strokeWidth={3} />}</C.Indicator>
    </C.Root>
  );
}

export function Switch({ className, ...props }: Sw.SwitchProps) {
  return (
    <Sw.Root
      className={cn(
        "relative mt-0.5 h-4 w-7 shrink-0 rounded-full bg-line-strong transition-colors duration-fast disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-accent",
        className,
      )}
      {...props}
    >
      <Sw.Thumb className="block size-3 translate-x-0.5 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,.25)] transition-transform duration-fast ease-out data-[state=checked]:translate-x-[14px]" />
    </Sw.Root>
  );
}
