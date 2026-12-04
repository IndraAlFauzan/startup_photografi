"use client";
import * as React from "react";
import * as D from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";

export const DropdownMenu = D.Root;
export const DropdownMenuTrigger = D.Trigger;

export function DropdownMenuContent({ className, align = "end", ...props }: D.DropdownMenuContentProps) {
  return (
    <D.Portal>
      <D.Content
        align={align}
        sideOffset={4}
        className={cn("z-[70] flex min-w-[220px] flex-col gap-px rounded-lg bg-surface p-1 shadow-popover data-[state=open]:animate-pop-in", className)}
        {...props}
      />
    </D.Portal>
  );
}

export function DropdownMenuItem({ icon, shortcut, danger, className, children, asChild, ...props }: D.DropdownMenuItemProps & { icon?: React.ReactNode; shortcut?: string; danger?: boolean }) {
  const inner = (content: React.ReactNode) => (
    <>
      {icon ?? <span className="w-3.5" />}
      <span className="flex-1 truncate">{content}</span>
      {shortcut ? <span className="pl-3 text-xs text-ink-subtle">{shortcut}</span> : null}
    </>
  );
  // asChild (mis. <Link>): isi ikon + label dimasukkan ke dalam elemen anak, karena Slot butuh satu anak.
  const body =
    asChild && React.isValidElement<{ children?: React.ReactNode }>(children)
      ? React.cloneElement(children, undefined, inner(children.props.children))
      : inner(children);
  return (
    <D.Item
      asChild={asChild}
      className={cn(
        "flex h-control-md cursor-pointer select-none items-center gap-2 rounded-sm px-2 text-sm text-ink outline-none transition-colors duration-instant data-[disabled]:cursor-not-allowed data-[highlighted]:bg-sunken data-[disabled]:text-ink-subtle [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-ink-muted",
        danger && "text-danger-fg data-[highlighted]:bg-danger-bg [&_svg]:text-danger-fg",
        className,
      )}
      {...props}
    >
      {body}
    </D.Item>
  );
}

export function DropdownMenuSeparator() {
  return <D.Separator className="-mx-1 my-1 h-px bg-line" />;
}

export function DropdownMenuLabel({ children }: { children: React.ReactNode }) {
  return <D.Label className="px-2 pb-1 pt-2 text-2xs font-medium text-ink-subtle">{children}</D.Label>;
}
