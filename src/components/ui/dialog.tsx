"use client";
import * as React from "react";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { IconButton } from "./icon-button";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

/** Modal di tengah: konfirmasi tindakan berisiko atau form singkat. */
export function DialogContent({ title, description, children, footer, size = "sm", persistent, className }: {
  title: React.ReactNode; description?: React.ReactNode; children?: React.ReactNode; footer?: React.ReactNode; size?: "sm" | "md" | "lg"; persistent?: boolean; className?: string;
}) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-[60] bg-overlay data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
      <D.Content
        onPointerDownOutside={persistent ? (e) => e.preventDefault() : undefined}
        className={cn(
          "fixed left-1/2 top-[12vh] z-[60] flex max-h-[80vh] w-[calc(100vw-32px)] -translate-x-1/2 flex-col overflow-auto rounded-xl bg-surface shadow-overlay data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in",
          size === "sm" ? "max-w-[440px]" : size === "md" ? "max-w-[560px]" : "max-w-[720px]",
          className,
        )}
      >
        <div className="flex items-start justify-between gap-3 pl-5 pr-4 pt-5">
          <D.Title className="text-md font-semibold tracking-[-0.01em]">{title}</D.Title>
          <D.Close asChild>
            <IconButton label="Tutup" size="sm" tooltip={false} icon={<X />} className="-mt-0.5" />
          </D.Close>
        </div>
        {description ? <D.Description className="mx-5 mt-1 text-sm text-ink-muted">{description}</D.Description> : <D.Description className="sr-only">{String(title)}</D.Description>}
        {children ? <div className="px-5 pt-4">{children}</div> : null}
        {footer ? <div className="flex justify-end gap-2 p-5">{footer}</div> : null}
      </D.Content>
    </D.Portal>
  );
}

/** Drawer kanan untuk detail satu objek. Tidak modal: daftar di belakangnya tetap bisa diklik; Esc menutup. */
export function SheetContent({ children, className, label }: { children: React.ReactNode; className?: string; label: string }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-[55] bg-overlay data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in md:bg-transparent" />
      <D.Content
        aria-describedby={undefined}
        onInteractOutside={(e) => e.preventDefault()}
        onOpenAutoFocus={(e) => e.preventDefault()}
        className={cn(
          "fixed inset-y-0 right-0 z-[55] flex w-full max-w-[480px] flex-col border-l border-line bg-surface shadow-overlay outline-none data-[state=closed]:animate-drawer-out data-[state=open]:animate-drawer-in",
          className,
        )}
      >
        <D.Title className="sr-only">{label}</D.Title>
        {children}
      </D.Content>
    </D.Portal>
  );
}
