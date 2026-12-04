"use client";
import * as P from "@radix-ui/react-popover";
import { cn } from "@/lib/utils";

export const Popover = P.Root;
export const PopoverTrigger = P.Trigger;
export const PopoverAnchor = P.Anchor;
export function PopoverContent({ className, align = "start", ...props }: P.PopoverContentProps) {
  return (
    <P.Portal>
      <P.Content align={align} sideOffset={4} collisionPadding={8} className={cn("z-[70] rounded-lg bg-surface shadow-popover outline-none data-[state=open]:animate-pop-in", className)} {...props} />
    </P.Portal>
  );
}
