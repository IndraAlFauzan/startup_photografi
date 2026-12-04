"use client";
import * as React from "react";
import { Page, PageHeader, Toolbar, SearchInput } from "@/components/app/page";
import { BookingRef, SimTag } from "@/components/app/bits";
import { Sheet, KV } from "@/components/app/sheet";
import { DataTable } from "@/components/ui/data-table";
import { Combobox } from "@/components/ui/combobox";
import { StatusOf } from "@/components/ui/status-badge";
import { useDB, useNow } from "@/data/store";
import { useQuery, useQueryText } from "@/lib/query";
import { msgMeta } from "@/lib/status";
import type { MessageLog } from "@/domain/types";
import { dateTime, relative } from "@/lib/format";

export default function Riwayat() {
  const { db } = useDB();
  const t = useNow();
  const q = useQuery();
  const [text, setText] = useQueryText("q");
  const st = q.getList("status"), ev = q.getList("event"), rc = q.get("to");
  const [open, setOpen] = React.useState<string | null>(null);
  const sl = (q.get("q") || "").toLowerCase();
  const rows = db.messages.filter((m) => (!st.length || st.includes(m.status)) && (!ev.length || ev.includes(m.event)) && (!rc || m.recipient === rc) && (!sl || m.name.toLowerCase().includes(sl) || (m.bookingId ?? "").toLowerCase().includes(sl) || m.phone.includes(sl)));
  const m = open ? db.messages.find((x) => x.id === open) : undefined;
  return (
    <Page>
      <PageHeader title="Riwayat Pesan" description="Semua pesan WhatsApp yang dipicu sistem atau dikirim admin, dengan status pengiriman dan referensi penyedia." actions={<SimTag />}>
        <Toolbar>
          <SearchInput value={text} onChange={setText} placeholder="Cari nama, HP, atau booking" />
          <Combobox multiple label="Status" value={st} onChange={(v) => q.set({ status: v })} options={Object.entries(msgMeta).map(([k, x]) => ({ value: k, label: x.label }))} />
          <Combobox multiple label="Event" value={ev} onChange={(v) => q.set({ event: v })} options={Array.from(new Set(db.messages.map((x) => x.event))).map((e) => ({ value: e, label: e }))} contentClassName="min-w-[280px]" />
          <Combobox label="Penerima" value={rc ?? ""} clearable onChange={(v) => q.set({ to: v })} options={[{ value: "customer", label: "Pelanggan" }, { value: "freelancer", label: "Freelancer" }]} />
        </Toolbar>
      </PageHeader>
      <DataTable<MessageLog> label="Riwayat pesan" rows={rows} getId={(x) => x.id} onRowClick={(x) => setOpen(x.id)} activeId={open} initialSort={{ id: "at", dir: "desc" }} storageKey="riwayat"
        columns={[
          { id: "at", header: "Waktu", cell: (x) => <span className="tabular" title={dateTime(x.at) + " WIB"}>{relative(x.at, t)}</span>, sort: (x) => x.at, hideable: false },
          { id: "ev", header: "Event", cell: (x) => x.event, sort: (x) => x.event },
          { id: "to", header: "Penerima", cell: (x) => <span className="block"><span className="block font-medium">{x.name}</span><span className="text-xs text-ink-muted">{x.recipient === "customer" ? "Pelanggan" : "Freelancer"} · {x.phone}</span></span>, sort: (x) => x.name },
          { id: "bk", header: "Booking", cell: (x) => (x.bookingId ? <BookingRef id={x.bookingId} /> : "—") },
          { id: "st", header: "Status", cell: (x) => <StatusOf meta={msgMeta[x.status]} />, sort: (x) => x.status },
          { id: "try", header: "Percobaan", align: "right", cell: (x) => x.attempts, defaultHidden: true },
        ]} />
      {m ? (
        <Sheet open onClose={() => setOpen(null)} title={m.event} sub={`${m.name} · ${m.phone}`}>
          <div className="flex flex-col gap-4">
            <div className="whitespace-pre-line rounded-lg bg-sunken px-3 py-2 text-sm">{m.body}</div>
            <KV items={[["Status", <StatusOf key="s" meta={msgMeta[m.status]} />], ["Waktu", `${dateTime(m.at)} WIB`], ["Percobaan", m.attempts], ["Ref. penyedia", <span key="r" className="font-mono text-xs">{m.providerRef ?? "—"}</span>], ["Kunci idempotensi", <span key="k" className="break-all font-mono text-2xs">{m.idempotencyKey}</span>], ["Error", m.error ?? "—"]]} />
          </div>
        </Sheet>
      ) : null}
    </Page>
  );
}
