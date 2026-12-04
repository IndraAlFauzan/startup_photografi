"use client";
import * as React from "react";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";

/** Panel kanan non-modal untuk detail entitas (pelanggan, freelancer, dll.). */
export function Sheet({ open, onClose, title, sub, actions, children, width = 560 }: { open: boolean; onClose: () => void; title: React.ReactNode; sub?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; width?: number }) {
  return (
    <D.Root open={open} onOpenChange={(o) => !o && onClose()} modal={false}>
      <D.Portal>
        <D.Content aria-describedby={undefined} onInteractOutside={(e) => e.preventDefault()} onOpenAutoFocus={(e) => e.preventDefault()} style={{ maxWidth: width }}
          className={cn("fixed inset-y-0 right-0 z-[55] flex w-full flex-col border-l border-line bg-surface shadow-overlay outline-none data-[state=closed]:animate-drawer-out data-[state=open]:animate-drawer-in")}>
          <div className="flex items-start gap-3 border-b border-line px-5 py-4">
            <div className="min-w-0 flex-1"><D.Title className="truncate text-md font-semibold">{title}</D.Title>{sub ? <div className="text-sm text-ink-muted">{sub}</div> : null}</div>
            {actions}
            <IconButton label="Tutup" shortcut="Esc" icon={<X />} onClick={onClose} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function KV({ items }: { items: [React.ReactNode, React.ReactNode][] }) {
  return <dl className="grid grid-cols-[128px_1fr] gap-x-4 gap-y-2.5 text-sm">{items.map(([k, v], i) => <React.Fragment key={i}><dt className="text-ink-muted">{k}</dt><dd className="min-w-0">{v}</dd></React.Fragment>)}</dl>;
}
