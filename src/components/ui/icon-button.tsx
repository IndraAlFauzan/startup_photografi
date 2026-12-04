"use client";
import * as React from "react";
import { cn } from "@/lib/utils";
import { Tooltip } from "./tooltip";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Wajib: aria-label sekaligus isi tooltip. */
  label: string;
  icon: React.ReactNode;
  variant?: "ghost" | "secondary";
  size?: "sm" | "md";
  active?: boolean;
  shortcut?: string;
  tooltip?: boolean;
};

export const IconButton = React.forwardRef<HTMLButtonElement, Props>(
  ({ label, icon, variant = "ghost", size = "md", active, shortcut, tooltip = true, className, ...props }, ref) => {
    const btn = (
      <button
        ref={ref}
        type="button"
        aria-label={label}
        aria-pressed={active === undefined ? undefined : active}
        className={cn(
          "inline-grid shrink-0 place-items-center border border-transparent text-ink-muted transition-[background-color,color,transform] duration-instant ease-standard hover:bg-sunken hover:text-ink active:translate-y-[0.5px] disabled:pointer-events-none disabled:opacity-50",
          size === "sm" ? "size-control-xs rounded-sm [&_svg]:size-3.5" : "size-control-sm rounded-md [&_svg]:size-4",
          variant === "secondary" && "border-line-strong bg-surface text-ink shadow-button",
          active && "bg-accent-soft text-accent hover:bg-accent-soft hover:text-accent",
          className,
        )}
        {...props}
      >
        {icon}
      </button>
    );
    return tooltip ? (
      <Tooltip content={label} shortcut={shortcut}>
        {btn}
      </Tooltip>
    ) : (
      btn
    );
  },
);
IconButton.displayName = "IconButton";
