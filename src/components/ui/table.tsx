import * as React from "react";
import { cn } from "@/lib/utils";

/** Tabel padat: header 36px, baris min 40px dengan padding vertikal 8px; tepi luar 20px. */
export function Table({ className, ...props }: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-surface">
      <table className={cn("w-full border-collapse text-sm", className)} {...props} />
    </div>
  );
}

export function Th({ className, align, ...props }: React.ThHTMLAttributes<HTMLTableCellElement> & { align?: "left" | "right" }) {
  return (
    <th
      scope="col"
      className={cn(
        "h-9 whitespace-nowrap border-b border-line bg-sunken px-4 text-left text-xs font-medium text-ink-muted first:pl-5 last:pr-5",
        align === "right" && "text-right",
        className,
      )}
      {...props}
    />
  );
}

export function Td({ className, align, ...props }: React.TdHTMLAttributes<HTMLTableCellElement> & { align?: "left" | "right" }) {
  return (
    <td
      className={cn(
        "h-10 whitespace-nowrap border-b border-line px-4 py-2 align-middle first:pl-5 last:pr-5 [tr:last-child_&]:border-b-0",
        align === "right" && "tabular text-right",
        className,
      )}
      {...props}
    />
  );
}

export function Tr({ className, selected, interactive, ...props }: React.HTMLAttributes<HTMLTableRowElement> & { selected?: boolean; interactive?: boolean }) {
  return (
    <tr
      aria-selected={selected || undefined}
      className={cn(
        "transition-colors duration-instant [&>td]:transition-colors",
        interactive && "cursor-pointer hover:[&>td]:bg-sunken",
        selected && "[&>td]:!bg-accent-soft",
        className,
      )}
      {...props}
    />
  );
}

export function Sub({ children }: { children: React.ReactNode }) {
  return <span className="mt-0.5 block text-xs text-ink-muted">{children}</span>;
}
