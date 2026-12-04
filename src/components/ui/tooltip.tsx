"use client";
import * as React from "react";
import * as T from "@radix-ui/react-tooltip";

export const TooltipProvider = ({ children }: { children: React.ReactNode }) => (
  <T.Provider delayDuration={400} skipDelayDuration={200}>
    {children}
  </T.Provider>
);

export function Tooltip({ content, shortcut, side = "bottom", children }: { content: React.ReactNode; shortcut?: string; side?: "top" | "bottom" | "left" | "right"; children: React.ReactNode }) {
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content
          side={side}
          sideOffset={6}
          className="z-[80] flex items-center gap-1.5 rounded-sm bg-ink px-2 py-1 text-xs font-medium text-bg shadow-popover data-[state=delayed-open]:animate-fade-in"
        >
          {content}
          {shortcut ? <span className="grid h-4 min-w-4 place-items-center rounded-xs bg-white/20 px-1 text-2xs leading-none">{shortcut}</span> : null}
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}

