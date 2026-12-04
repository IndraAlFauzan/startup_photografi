"use client";
import { Card, Empty, PageTitle } from "@/components/portal/kit";
import { usePortal } from "@/components/portal/portal-context";
import { useMine } from "@/components/portal/use-mine";
import { StatusOf } from "@/components/ui/status-badge";
import { msgMeta } from "@/lib/status";
import { dateTime, relative } from "@/lib/format";

export default function PortalNotifikasi() {
  const { fid } = usePortal();
  const m = useMine(fid);
  return (
    <div>
      <PageTitle title="Notifikasi" sub="Pesan WhatsApp otomatis yang dikirim sistem kepada Anda (adapter simulasi)." />
      <Card>
        {m.messages.length ? <ul>{m.messages.map((x) => (
          <li key={x.id} className="flex items-start gap-3 border-t border-line px-4 py-3 first:border-t-0">
            <div className="min-w-0 flex-1"><div className="text-sm font-medium">{x.event}</div><p className="whitespace-pre-line text-sm text-ink-muted">{x.body}</p><div className="mt-1 text-2xs text-ink-subtle" title={dateTime(x.at) + " WIB"}>{relative(x.at, m.t)}{x.bookingId ? ` · ${x.bookingId}` : ""}</div></div>
            <StatusOf meta={msgMeta[x.status]} />
          </li>
        ))}</ul> : <Empty>Belum ada pesan.</Empty>}
      </Card>
    </div>
  );
}
