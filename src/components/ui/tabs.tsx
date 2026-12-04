"use client";
import * as React from "react";
import * as T from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

export type TabItem = { value: string; label: React.ReactNode; count?: number };

/** segmented = filter cepat di toolbar; underline = bagian di dalam halaman/drawer. */
export function TabList({ items, variant = "segmented", className }: { items: TabItem[]; variant?: "segmented" | "underline"; className?: string }) {
  return (
    <T.List
      className={cn(
        variant === "segmented"
          ? "inline-flex h-control-md items-center gap-0.5 rounded-md border border-line bg-sunken p-0.5"
          : "flex items-center gap-5 border-b border-line",
        className,
      )}
    >
      {items.map((it) => (
        <T.Trigger
          key={it.value}
          value={it.value}
          className={cn(
            "inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-ink-muted outline-none transition-[background-color,color,box-shadow] duration-instant hover:text-ink focus-visible:shadow-[0_0_0_2px_var(--focus-ring)]",
            variant === "segmented"
              ? "h-full rounded-sm px-2.5 data-[state=active]:bg-surface data-[state=active]:text-ink data-[state=active]:shadow-[var(--shadow-button),0_0_0_1px_var(--border)]"
              : "h-10 shadow-[inset_0_-2px_0_transparent] data-[state=active]:text-ink data-[state=active]:shadow-[inset_0_-2px_0_var(--ink)]",
          )}
        >
          {it.label}
          {it.count !== undefined ? <span className="tabular text-xs font-normal text-ink-subtle">{it.count}</span> : null}
        </T.Trigger>
      ))}
    </T.List>
  );
}

export const Tabs = T.Root;
export const TabPanel = T.Content;
