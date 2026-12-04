"use client";
import * as React from "react";
import { Page, PageHeader, Toolbar, SearchInput } from "@/components/app/page";
import { ExportButton } from "@/components/app/report";
import { openBooking } from "@/components/app/booking-drawer";
import { DataTable } from "@/components/ui/data-table";
import { Combobox } from "@/components/ui/combobox";
import { StatusBadge } from "@/components/ui/status-badge";
import { useDB } from "@/data/store";
import { useQuery, useQueryText } from "@/lib/query";
import type { AuditLog } from "@/domain/types";
import { dateTime } from "@/lib/format";

export default function Log() {
  const { db, ix } = useDB();
  const q = useQuery();
  const [text, setText] = useQueryText("q");
  const ent = q.getList("entity"), actor = q.getList("actor");
  const sl = (q.get("q") || "").toLowerCase();
  const rows = db.audit.filter((l) => (!ent.length || ent.includes(l.entity)) && (!actor.length || actor.includes(l.actor)) && (!sl || (l.entityId + l.action + (l.after ?? "")).toLowerCase().includes(sl)));
  return (
    <Page>
      <PageHeader title="Log Aktivitas" description="Jejak audit semua perubahan: siapa, kapan, sebelum → sesudah, dan hasilnya. Tidak memuat kredensial atau data sensitif." actions={<ExportButton name="log-aktivitas" header={["Waktu (WIB)", "Pengguna", "Entitas", "ID", "Aksi", "Sebelum", "Sesudah", "Hasil"]} rows={rows.map((l) => [dateTime(l.at), l.actor, l.entity, l.entityId, l.action, l.before ?? "", l.after ?? "", l.result])} />}>
        <Toolbar>
          <SearchInput value={text} onChange={setText} placeholder="Cari ID atau aksi" />
          <Combobox multiple label="Entitas" value={ent} onChange={(v) => q.set({ entity: v })} options={Array.from(new Set(db.audit.map((l) => l.entity))).map((e) => ({ value: e, label: e }))} />
          <Combobox multiple label="Pengguna" value={actor} onChange={(v) => q.set({ actor: v })} options={Array.from(new Set(db.audit.map((l) => l.actor))).map((e) => ({ value: e, label: e }))} />
        </Toolbar>
      </PageHeader>
      <DataTable<AuditLog> label="Log aktivitas" rows={rows} getId={(l) => l.id} initialSort={{ id: "at", dir: "desc" }} pageSize={100}
        columns={[
          { id: "at", header: "Waktu (WIB)", cell: (l) => <span className="tabular">{dateTime(l.at)}</span>, sort: (l) => l.at, hideable: false },
          { id: "u", header: "Pengguna", cell: (l) => l.actor },
          { id: "e", header: "Entitas", cell: (l) => <span className="block"><span className="block">{l.entity}</span>{ix.booking.get(l.entityId) ? <button type="button" className="font-mono text-2xs underline" onClick={() => openBooking(l.entityId)}>{l.entityId}</button> : <span className="font-mono text-2xs text-ink-muted">{l.entityId}</span>}</span> },
          { id: "a", header: "Aksi", cell: (l) => l.action },
          { id: "c", header: "Perubahan", cell: (l) => <span className="block max-w-[360px] truncate text-ink-muted" title={`${l.before ?? ""} → ${l.after ?? ""}`}>{l.before ? `${l.before} → ` : ""}{l.after ?? "—"}</span> },
          { id: "r", header: "Hasil", cell: (l) => <StatusBadge tone={l.result === "ok" ? "success" : l.result === "partial" ? "warning" : "danger"}>{l.result === "ok" ? "Berhasil" : l.result === "partial" ? "Sebagian" : "Gagal"}</StatusBadge> },
        ]} />
    </Page>
  );
}
