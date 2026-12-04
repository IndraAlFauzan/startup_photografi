"use client";
import * as React from "react";
import { toast } from "sonner";
import { CalendarDays, CreditCard, FolderOpen, Mail, MessageCircle, Loader2 } from "lucide-react";
import { Page, PageHeader } from "@/components/app/page";
import { SimTag } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { StatusBadge } from "@/components/ui/status-badge";
import { useDB, useNow } from "@/data/store";
import { testIntegration, setIntegrationSimulated } from "@/data/actions";
import type { IntegrationKey } from "@/domain/types";
import { relative } from "@/lib/format";

const ICON: Record<IntegrationKey, React.ElementType> = { drive: FolderOpen, calendar: CalendarDays, whatsapp: MessageCircle, gateway: CreditCard, email: Mail };
const ST = { simulated: ["Adapter simulasi", "warning"], connected: ["Terhubung", "success"], error: ["Error", "danger"], disconnected: ["Tidak terhubung", "neutral"] } as const;

export default function Integrasi() {
  const { db } = useDB();
  const t = useNow();
  const [busy, setBusy] = React.useState<IntegrationKey | null>(null);
  return (
    <Page wide={false}>
      <PageHeader title="Integrasi" description="Layanan luar yang dipakai operasional. Kredensial disimpan terenkripsi di backend dan tidak pernah ditampilkan atau ditulis ke log." actions={<SimTag />} />
      <Callout tone="warning" title="Belum ada kredensial sungguhan">Semua integrasi berjalan dengan adapter simulasi berlabel jelas. Aplikasi tidak mengirim WhatsApp, menerima pembayaran, membuat folder Drive, atau mentransfer honor sungguhan. Hubungkan kredensial di backend (NestJS) untuk mengganti adapter.</Callout>
      <ul className="flex flex-col overflow-hidden rounded-lg border border-line">
        {db.integrations.map((i) => { const I = ICON[i.key]; const [l, tn] = ST[i.status]; return (
          <li key={i.key} className="flex flex-wrap items-start gap-4 border-b border-line px-5 py-4 last:border-b-0">
            <span className="grid size-9 place-items-center rounded-md bg-sunken"><I className="size-4 text-ink-muted" /></span>
            <div className="min-w-0 flex-1"><div className="flex items-center gap-2 font-medium">{i.name}<StatusBadge tone={tn}>{l}</StatusBadge></div><p className="mt-0.5 text-sm text-ink-muted">{i.detail}</p><p className="mt-1 text-xs text-ink-subtle">Aktivitas terakhir {relative(i.lastSync, t)}</p></div>
            <div className="flex gap-2">
              <Button size="sm" disabled={busy === i.key || i.status === "disconnected"} onClick={async () => { setBusy(i.key); const r = await testIntegration(i.key); setBusy(null); r.ok ? toast.success(r.message) : toast.error(r.message); }}>{busy === i.key ? <Loader2 className="animate-spin" /> : null}Uji koneksi</Button>
              {i.status === "disconnected" ? <Button size="sm" variant="primary" onClick={() => { setIntegrationSimulated(i.key, true); toast.success(`${i.name}: adapter simulasi aktif`); }}>Aktifkan simulasi</Button> : <Button size="sm" variant="ghost" onClick={() => { setIntegrationSimulated(i.key, false); toast.success(`${i.name} diputus`); }}>Putuskan</Button>}
            </div>
          </li>
        ); })}
      </ul>
    </Page>
  );
}
