"use client";
import * as React from "react";
import Link from "next/link";
import { Bell, CreditCard, Handshake, MessageSquareWarning, Server, Wand2, CalendarRange } from "lucide-react";
import { Page, PageHeader } from "@/components/app/page";
import { ViewChips } from "@/components/app/views";
import { Button } from "@/components/ui/button";
import { useDB, useNow } from "@/data/store";
import { markNotifications } from "@/data/actions";
import { relative, dateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AppNotification } from "@/domain/types";

const ICON: Record<AppNotification["kind"], React.ElementType> = { booking: CalendarRange, payment: CreditCard, assignment: Handshake, editing: Wand2, message: MessageSquareWarning, system: Server };
const KIND_LABEL: Record<AppNotification["kind"], string> = { booking: "Booking", payment: "Pembayaran", assignment: "Penugasan", editing: "Editing", message: "Pesan", system: "Sistem" };

export default function Notifikasi() {
  const { db } = useDB();
  const t = useNow();
  const [view, setView] = React.useState<"all" | "unread" | AppNotification["kind"]>("unread");
  const list = db.notifications.filter((n) => (view === "all" ? true : view === "unread" ? !n.read : n.kind === view));
  const unread = db.notifications.filter((n) => !n.read);
  return (
    <Page wide={false}>
      <PageHeader title="Notifikasi" description="Kejadian sistem yang perlu Anda ketahui. Klik untuk membuka halaman terkait; tandai dibaca bila sudah ditangani."
        actions={<Button disabled={!unread.length} onClick={() => markNotifications(unread.map((n) => n.id))}>Tandai semua dibaca</Button>} />
      <ViewChips value={view} onChange={setView} views={[{ id: "unread", label: "Belum dibaca", count: unread.length }, { id: "all", label: "Semua", count: db.notifications.length }, ...(["payment", "assignment", "message", "system"] as const).map((k) => ({ id: k, label: KIND_LABEL[k], count: db.notifications.filter((n) => n.kind === k).length }))]} />
      <ul className="flex flex-col overflow-hidden rounded-lg border border-line">
        {list.length === 0 ? <li className="flex flex-col items-center gap-2 py-14 text-sm text-ink-muted"><Bell className="size-5" />Tidak ada notifikasi di tampilan ini.</li> : list.map((n) => {
          const I = ICON[n.kind];
          return (
            <li key={n.id} className={cn("flex items-start gap-3 border-b border-line px-4 py-3 last:border-b-0", !n.read && "bg-[color-mix(in_srgb,var(--info-bg)_45%,var(--surface))]")}>
              <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-sunken text-ink-muted"><I className="size-3.5" /></span>
              <Link href={n.href} onClick={() => markNotifications([n.id])} className="min-w-0 flex-1 rounded-sm">
                <span className="flex items-center gap-2 text-sm font-medium">{!n.read ? <span className="size-1.5 rounded-full bg-info-fg" aria-label="Belum dibaca" /> : null}{n.title}</span>
                <span className="block truncate text-sm text-ink-muted">{n.body}</span>
                <span className="block text-xs text-ink-subtle" title={dateTime(n.at) + " WIB"}>{KIND_LABEL[n.kind]} · {relative(n.at, t)}</span>
              </Link>
              <Button size="sm" variant="ghost" onClick={() => markNotifications([n.id], !n.read)}>{n.read ? "Tandai belum dibaca" : "Tandai dibaca"}</Button>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
