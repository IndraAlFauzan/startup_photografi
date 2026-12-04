"use client";
import * as React from "react";
import { toast } from "sonner";
import { Card, CardHead, PageTitle } from "@/components/portal/kit";
import { usePortal } from "@/components/portal/portal-context";
import { useMine } from "@/components/portal/use-mine";
import { Avatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Input } from "@/components/ui/field";
import { Switch } from "@/components/ui/checkbox";
import { useDB } from "@/data/store";
import { flUpdateProfile } from "@/data/actions";
import type { ServiceType } from "@/domain/types";
import { dateLabel, pct } from "@/lib/format";

const SKILLS: ServiceType[] = ["Wisuda", "Prewedding", "Wedding", "Couple", "Family", "Personal", "Event", "Corporate"];

export default function PortalProfil() {
  const { fid } = usePortal();
  const { db, ix } = useDB();
  const m = useMine(fid);
  const f = ix.fl.get(fid)!;
  const [x, setX] = React.useState({ phone: f.phone, email: f.email, coverage: f.coverage, skills: f.skills, canEdit: f.canEdit });
  React.useEffect(() => setX({ phone: f.phone, email: f.email, coverage: f.coverage, skills: f.skills, canEdit: f.canEdit }), [f]);
  const dirty = JSON.stringify(x) !== JSON.stringify({ phone: f.phone, email: f.email, coverage: f.coverage, skills: f.skills, canEdit: f.canEdit });
  const done = m.jobs.filter((j) => j.b.status === "delivered").length;
  return (
    <div className="flex flex-col gap-4">
      <PageTitle title="Profil" />
      <Card className="flex items-center gap-4 p-4">
        <Avatar name={f.name} size={48} />
        <div className="min-w-0 flex-1"><div className="text-md font-semibold">{f.name}</div><div className="text-sm text-ink-muted">{ix.region.get(f.regionId)!.city} · bergabung {dateLabel(f.joinedAt)}</div></div>
        <div className="grid grid-cols-2 gap-4 text-center text-sm"><div><div className="tabular text-lg font-semibold">{done}</div><div className="text-xs text-ink-muted">selesai</div></div><div><div className="tabular text-lg font-semibold">{pct(f.onTimeRate)}</div><div className="text-xs text-ink-muted">tepat waktu</div></div></div>
      </Card>
      <Card>
        <CardHead title="Data & layanan" sub="Perubahan wilayah dan layanan langsung memengaruhi penawaran pekerjaan yang Anda terima." />
        <div className="grid gap-3 px-4 pb-4 sm:grid-cols-2">
          <label className="text-sm">WhatsApp<Input className="mt-1" value={x.phone} onChange={(e) => setX({ ...x, phone: e.target.value })} /></label>
          <label className="text-sm">Email<Input className="mt-1" value={x.email} onChange={(e) => setX({ ...x, email: e.target.value })} /></label>
          <label className="text-sm">Kota yang bersedia didatangi<Combobox multiple className="mt-1 w-full" value={x.coverage} onChange={(v) => setX({ ...x, coverage: v })} options={db.regions.map((r) => ({ value: r.id, label: r.city, group: r.province }))} /></label>
          <label className="text-sm">Jenis layanan<Combobox multiple className="mt-1 w-full" value={x.skills} onChange={(v) => setX({ ...x, skills: v as ServiceType[] })} options={SKILLS.map((s) => ({ value: s, label: s }))} /></label>
          <label className="flex items-center justify-between gap-3 text-sm sm:col-span-2">Saya juga mengerjakan editing (menjadi editor bawaan untuk sesi saya)<Switch checked={x.canEdit} onCheckedChange={(v) => setX({ ...x, canEdit: v })} /></label>
          <div className="sm:col-span-2"><Button variant="primary" disabled={!dirty} onClick={() => { const r = flUpdateProfile(fid, x); r.ok ? toast.success(r.message) : toast.error(r.message); }}>Simpan profil</Button></div>
        </div>
      </Card>
    </div>
  );
}
