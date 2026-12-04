"use client";
import * as React from "react";
import { Card, Empty, JobCard, PageTitle } from "@/components/portal/kit";
import { usePortal } from "@/components/portal/portal-context";
import { useMine } from "@/components/portal/use-mine";
import { ViewChips } from "@/components/app/views";
import { relative } from "@/lib/format";

type V = "active" | "late" | "done";
export default function PortalEditing() {
  const { fid } = usePortal();
  const m = useMine(fid);
  const late = m.editing.filter((j) => j.b.editingDue && Date.parse(j.b.editingDue) < m.t);
  const [v, setV] = React.useState<V>(late.length ? "late" : "active");
  const list = (v === "active" ? m.editing : v === "late" ? late : m.doneEditing).slice().sort((a, b) => (a.b.editingDue ?? "").localeCompare(b.b.editingDue ?? ""));
  return (
    <div>
      <PageTitle title="Editing" sub="Pekerjaan editing Anda, diurutkan dari deadline terdekat. Sebagai fotografer sesi, Anda otomatis menjadi editor kecuali admin mengalihkannya." />
      <ViewChips value={v} onChange={setV} views={[{ id: "active", label: "Aktif", count: m.editing.length }, { id: "late", label: "Terlambat", count: late.length, tone: "danger" }, { id: "done", label: "Menunggu dikirim admin", count: m.doneEditing.length }]} />
      <Card className="mt-3">
        {list.length ? list.map((j) => {
          const isLate = j.b.editingDue && Date.parse(j.b.editingDue) < m.t && v !== "done";
          return <JobCard key={j.b.id} b={j.b} role="Editor" note={<span className="flex flex-wrap gap-x-3"><span className={isLate ? "font-medium text-danger-fg" : "text-ink-muted"}>Deadline {relative(j.b.editingDue!, m.t)}</span><span className="text-ink-muted">Mentah {j.b.rawFiles} · hasil {j.b.editedFiles}</span></span>} />;
        }) : <Empty>{v === "late" ? "Tidak ada editing terlambat. Mantap!" : "Tidak ada pekerjaan di tampilan ini."}</Empty>}
      </Card>
    </div>
  );
}
