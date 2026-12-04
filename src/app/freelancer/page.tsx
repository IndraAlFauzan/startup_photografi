"use client";
import * as React from "react";
import { toast } from "sonner";
import { Plus, Pencil, ShieldCheck } from "lucide-react";
import { Page, PageHeader, Toolbar, SearchInput } from "@/components/app/page";
import { ViewChips } from "@/components/app/views";
import { Sheet, KV } from "@/components/app/sheet";
import { BookingTable } from "@/components/app/booking-table";
import { Tag } from "@/components/app/bits";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Field, Input } from "@/components/ui/field";
import { Switch } from "@/components/ui/checkbox";
import { StatusBadge, StatusOf } from "@/components/ui/status-badge";
import { useDB, useNow } from "@/data/store";
import { saveFreelancer, verifyBank } from "@/data/actions";
import { useQuery, useQueryText } from "@/lib/query";
import { editingLoad } from "@/domain/rules";
import { earningMeta } from "@/lib/status";
import type { Freelancer, ServiceType } from "@/domain/types";
import { rupiah, pct, dateLabel } from "@/lib/format";

const SKILLS: ServiceType[] = ["Wisuda", "Prewedding", "Wedding", "Couple", "Family", "Personal", "Event", "Corporate"];
const DOW = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export default function FreelancerPage() {
  const { db, ix } = useDB();
  const t = useNow();
  const q = useQuery();
  const view = q.get("view", "active");
  const [text, setText] = useQueryText("q");
  const city = q.getList("city"), skill = q.getList("skill");
  const id = q.get("id");
  const [creating, setCreating] = React.useState(false);
  const week = React.useMemo(() => new Map(db.freelancers.map((f) => [f.id, (ix.assignmentsByFreelancer.get(f.id) ?? []).filter((a) => a.status === "accepted" && a.role === "photographer" && (() => { const b = ix.booking.get(a.bookingId)!; const s = Date.parse(b.start); return !b.exception && s >= t && s < t + 7 * 86_400_000; })()).length])), [db, ix, t]);
  const sl = (q.get("q") || "").toLowerCase();
  const rows = db.freelancers.filter((f) => (view === "active" ? f.active : view === "inactive" ? !f.active : view === "bank" ? !f.bank.verified : view === "editor" ? f.canEdit && f.active : true) && (!city.length || f.coverage.some((c) => city.includes(c))) && (!skill.length || skill.some((s) => f.skills.includes(s as ServiceType))) && (!sl || f.name.toLowerCase().includes(sl) || f.phone.includes(sl)));
  const f = id ? ix.fl.get(id) : undefined;
  const blank: Freelancer = { id: `fl-${String(db.freelancers.length + 1).padStart(3, "0")}`, name: "", phone: "", email: "", regionId: db.regions[0]!.id, coverage: [db.regions[0]!.id], skills: ["Wisuda"], canEdit: true, rate: 300_000, maxSessionsPerDay: 5, maxEditing: 6, bank: { name: "BCA", last4: "", holder: "", verified: false }, active: true, onTimeRate: 1, joinedAt: new Date(t).toISOString(), offDays: [] };
  return (
    <Page>
      <PageHeader title="Freelancer" description="Fotografer lepas per kota. Cakupan wilayah, keahlian, dan kapasitas harian dipakai untuk rekomendasi & penugasan otomatis." actions={<Button variant="primary" onClick={() => setCreating(true)}><Plus />Tambah freelancer</Button>}>
        <ViewChips value={view} onChange={(v) => q.set({ view: v === "active" ? null : v })} views={[{ id: "active", label: "Aktif", count: db.freelancers.filter((x) => x.active).length }, { id: "editor", label: "Menerima editing", count: db.freelancers.filter((x) => x.canEdit && x.active).length }, { id: "bank", label: "Rekening belum verifikasi", count: db.freelancers.filter((x) => !x.bank.verified).length, tone: "warning" }, { id: "inactive", label: "Nonaktif", count: db.freelancers.filter((x) => !x.active).length }, { id: "all", label: "Semua", count: db.freelancers.length }]} />
        <Toolbar><SearchInput value={text} onChange={setText} placeholder="Cari nama atau HP" />
          <Combobox multiple label="Melayani kota" value={city} onChange={(v) => q.set({ city: v })} options={db.regions.map((r) => ({ value: r.id, label: r.city, group: r.province }))} />
          <Combobox multiple label="Keahlian" value={skill} onChange={(v) => q.set({ skill: v })} options={SKILLS.map((s) => ({ value: s, label: s }))} /></Toolbar>
      </PageHeader>
      <DataTable<Freelancer> label="Freelancer" rows={rows} getId={(x) => x.id} onRowClick={(x) => q.set({ id: x.id })} activeId={id} initialSort={{ id: "name", dir: "asc" }} storageKey="freelancer"
        columns={[
          { id: "name", header: "Nama", cell: (x) => <span className="block"><span className="block font-medium">{x.name}</span><span className="text-xs text-ink-muted">{x.phone}</span></span>, sort: (x) => x.name, hideable: false },
          { id: "home", header: "Domisili", cell: (x) => ix.region.get(x.regionId)!.city, sort: (x) => ix.region.get(x.regionId)!.city },
          { id: "cov", header: "Cakupan", cell: (x) => <span className="block max-w-[200px] truncate text-ink-muted">{x.coverage.map((c) => ix.region.get(c)!.city).join(", ")}</span> },
          { id: "sk", header: "Keahlian", cell: (x) => <span className="flex max-w-[220px] flex-wrap gap-1">{x.skills.map((s) => <Tag key={s}>{s}</Tag>)}</span> },
          { id: "wk", header: "Sesi 7 hari", align: "right", cell: (x) => week.get(x.id), sort: (x) => week.get(x.id)! },
          { id: "ed", header: "Editing aktif", align: "right", cell: (x) => `${editingLoad(db, ix, x.id)}/${x.maxEditing}`, sort: (x) => editingLoad(db, ix, x.id) },
          { id: "ot", header: "Tepat waktu", align: "right", cell: (x) => pct(x.onTimeRate), sort: (x) => x.onTimeRate },
          { id: "rate", header: "Tarif dasar", align: "right", cell: (x) => rupiah(x.rate), sort: (x) => x.rate, defaultHidden: true },
          { id: "bank", header: "Rekening", cell: (x) => x.bank.verified ? <span className="text-ink-muted">{x.bank.name} •••• {x.bank.last4}</span> : <StatusBadge tone="warning">Belum verifikasi</StatusBadge> },
          { id: "st", header: "Status", cell: (x) => <StatusBadge tone={x.active ? "success" : "neutral"}>{x.active ? "Aktif" : "Nonaktif"}</StatusBadge> },
        ]} />
      {f ? <FreelancerSheet f={f} onClose={() => q.set({ id: null })} /> : null}
      {creating ? <FreelancerSheet f={blank} isNew onClose={() => setCreating(false)} /> : null}
    </Page>
  );
}

function FreelancerSheet({ f, isNew, onClose }: { f: Freelancer; isNew?: boolean; onClose: () => void }) {
  const { db, ix } = useDB();
  const t = useNow();
  const [edit, setEdit] = React.useState(!!isNew);
  const [x, setX] = React.useState(f);
  React.useEffect(() => { setX(f); setEdit(!!isNew); }, [f, isNew]);
  const upcoming = db.bookings.filter((b) => (ix.assignmentsByFreelancer.get(f.id) ?? []).some((a) => a.bookingId === b.id && (a.status === "accepted" || a.status === "offered")) && Date.parse(b.end) > t - 14 * 86_400_000);
  const earn = db.earnings.filter((e) => e.freelancerId === f.id);
  const sum = (s: string) => earn.filter((e) => e.status === s).reduce((a, e) => a + e.amount + e.adjustment, 0);
  const save = () => { const r = saveFreelancer(x); if (r.ok) { toast.success(r.message); if (isNew) onClose(); else setEdit(false); } else toast.error(r.message); };
  return (
    <Sheet open onClose={onClose} title={isNew ? "Freelancer baru" : f.name} sub={isNew ? undefined : `${ix.region.get(f.regionId)!.city} · bergabung ${dateLabel(f.joinedAt)}`} width={760}
      actions={isNew ? null : <Button size="sm" onClick={() => setEdit((e) => !e)}><Pencil />{edit ? "Batal ubah" : "Ubah"}</Button>}>
      {edit ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nama" required>{(p) => <Input {...p} value={x.name} onChange={(e) => setX({ ...x, name: e.target.value })} />}</Field>
          <Field label="WhatsApp">{(p) => <Input {...p} value={x.phone} onChange={(e) => setX({ ...x, phone: e.target.value })} />}</Field>
          <Field label="Domisili">{(p) => <Combobox {...p} value={x.regionId} onChange={(v) => setX({ ...x, regionId: v, coverage: Array.from(new Set([v, ...x.coverage])) })} options={db.regions.map((r) => ({ value: r.id, label: r.city, group: r.province }))} />}</Field>
          <Field label="Wilayah layanan" hint="Kota yang bersedia didatangi">{(p) => <Combobox {...p} multiple value={x.coverage} onChange={(v) => setX({ ...x, coverage: v })} options={db.regions.map((r) => ({ value: r.id, label: r.city, group: r.province }))} />}</Field>
          <Field label="Keahlian">{(p) => <Combobox {...p} multiple value={x.skills} onChange={(v) => setX({ ...x, skills: v as ServiceType[] })} options={SKILLS.map((s) => ({ value: s, label: s }))} />}</Field>
          <Field label="Hari libur rutin">{(p) => <Combobox {...p} multiple value={x.offDays.map(String)} onChange={(v) => setX({ ...x, offDays: v.map(Number) })} options={DOW.map((d, i) => ({ value: String(i), label: d }))} />}</Field>
          <Field label="Tarif dasar per sesi (Rp)">{(p) => <Input {...p} inputMode="numeric" value={x.rate} onChange={(e) => setX({ ...x, rate: Number(e.target.value.replace(/\D/g, "")) || 0 })} />}</Field>
          <Field label="Maks. sesi per hari">{(p) => <Input {...p} inputMode="numeric" value={x.maxSessionsPerDay} onChange={(e) => setX({ ...x, maxSessionsPerDay: Number(e.target.value.replace(/\D/g, "")) || 0 })} />}</Field>
          <Field label="Maks. editing paralel">{(p) => <Input {...p} inputMode="numeric" value={x.maxEditing} onChange={(e) => setX({ ...x, maxEditing: Number(e.target.value.replace(/\D/g, "")) || 0 })} />}</Field>
          <Field label="Bank">{(p) => <Combobox {...p} value={x.bank.name} onChange={(v) => setX({ ...x, bank: { ...x.bank, name: v, verified: false } })} options={["BCA", "Mandiri", "BRI", "BNI", "BSI", "CIMB Niaga", "Permata"].map((b) => ({ value: b, label: b }))} />}</Field>
          <Field label="4 digit terakhir rekening" hint="Nomor lengkap tidak disimpan di dashboard">{(p) => <Input {...p} maxLength={4} value={x.bank.last4} onChange={(e) => setX({ ...x, bank: { ...x.bank, last4: e.target.value.replace(/\D/g, ""), verified: false } })} />}</Field>
          <label className="flex items-center justify-between gap-3 text-sm">Menerima pekerjaan editing<Switch checked={x.canEdit} onCheckedChange={(v) => setX({ ...x, canEdit: v })} /></label>
          <label className="flex items-center justify-between gap-3 text-sm">Aktif<Switch checked={x.active} onCheckedChange={(v) => setX({ ...x, active: v })} /></label>
          <div className="col-span-2 flex gap-2"><Button variant="primary" onClick={save}>Simpan</Button>{!isNew ? <Button variant="ghost" onClick={() => setEdit(false)}>Batal</Button> : null}</div>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <KV items={[
            ["Wilayah layanan", f.coverage.map((c) => ix.region.get(c)!.city).join(", ")], ["Keahlian", f.skills.join(", ")], ["Editing", f.canEdit ? `Ya · ${editingLoad(db, ix, f.id)}/${f.maxEditing} aktif` : "Tidak"],
            ["Kapasitas", `${f.maxSessionsPerDay} sesi/hari`], ["Hari libur", f.offDays.map((d) => DOW[d]).join(", ") || "—"], ["Tanggal diblokir", (f.blockedDates ?? []).join(", ") || "—"], ["Portal", <a key="p" href={`/portal?as=${f.id}`} target="_blank" rel="noopener noreferrer" className="font-medium text-accent hover:underline">Lihat portal sebagai {f.name.split(" ")[0]}</a>], ["Tarif dasar", rupiah(f.rate)],
            ["Rekening", <span key="b" className="flex items-center gap-2">{f.bank.name} •••• {f.bank.last4} {f.bank.verified ? <StatusBadge tone="success">Terverifikasi</StatusBadge> : <Button size="sm" onClick={() => toast.success(verifyBank(f.id).message)}><ShieldCheck />Tandai terverifikasi</Button>}</span>],
          ]} />
          <div className="grid grid-cols-3 gap-2 text-sm">{(["pending", "eligible", "paid"] as const).map((s) => <div key={s} className="rounded-md border border-line px-3 py-2"><StatusOf meta={earningMeta[s]} /><div className="tabular mt-1 font-semibold">{rupiah(sum(s))}</div></div>)}</div>
          <div><h3 className="mb-2 text-sm font-semibold">Penugasan (14 hari terakhir & mendatang)</h3><BookingTable rows={upcoming} label="Penugasan freelancer" bulk={[]} cols={["id", "customer", "location", "session", "status"]} exportName={`freelancer-${f.id}`} /></div>
        </div>
      )}
    </Sheet>
  );
}
