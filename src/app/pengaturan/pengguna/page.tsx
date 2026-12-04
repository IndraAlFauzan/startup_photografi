"use client";
import * as React from "react";
import { toast } from "sonner";
import { UserPlus } from "lucide-react";
import { Page, PageHeader, Section } from "@/components/app/page";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { Switch } from "@/components/ui/checkbox";
import { StatusBadge } from "@/components/ui/status-badge";
import { useDB, useNow } from "@/data/store";
import { inviteUser, updateUser } from "@/data/actions";
import type { TenantUser } from "@/domain/types";
import { relative } from "@/lib/format";

const PERMS = [["booking", "Booking & reschedule"], ["jadwal", "Jadwal & sesi"], ["penugasan", "Penugasan freelancer"], ["editing", "Editing & pengiriman"], ["folder", "Folder foto"], ["inbox", "Customer inbox"], ["verifikasi", "Verifikasi pembayaran"], ["honor", "Honor & payout"], ["katalog", "Katalog & harga"], ["laporan", "Laporan keuangan"], ["pengaturan", "Pengaturan"]] as const;

export default function Pengguna() {
  const { db } = useDB();
  const t = useNow();
  const [inv, setInv] = React.useState(false);
  const [f, setF] = React.useState({ name: "", email: "", perms: ["booking", "jadwal", "penugasan", "inbox"] as string[] });
  return (
    <Page wide={false}>
      <PageHeader title="Pengguna & Hak Akses" description="Tenant Owner memiliki akses penuh. Tenant Admin hanya bisa membuka modul yang diizinkan. Freelancer dan pelanggan memakai portal terpisah dan tidak masuk ke dashboard ini." actions={<Button variant="primary" onClick={() => setInv(true)}><UserPlus />Undang admin</Button>} />
      <DataTable<TenantUser> label="Pengguna" rows={db.users} getId={(u) => u.id}
        columns={[
          { id: "n", header: "Nama", cell: (u) => <span className="block"><span className="block font-medium">{u.name}</span><span className="text-xs text-ink-muted">{u.email}</span></span>, hideable: false },
          { id: "r", header: "Peran", cell: (u) => <StatusBadge tone={u.role === "Tenant Owner" ? "info" : "neutral"}>{u.role}</StatusBadge> },
          { id: "p", header: "Hak akses", cell: (u) => u.role === "Tenant Owner" ? "Semua modul" : <Combobox size="sm" multiple aria-label={`Hak akses ${u.name}`} value={u.permissions} onChange={(v) => { const r = updateUser(u.id, { permissions: v }); r.ok ? toast.success(r.message) : toast.error(r.message); }} options={PERMS.map(([k, l]) => ({ value: k, label: l }))} className="w-56" /> },
          { id: "l", header: "Aktif terakhir", cell: (u) => (u.lastActive ? relative(u.lastActive, t) : "Belum login") },
          { id: "a", header: "Aktif", cell: (u) => <Switch checked={u.active} disabled={u.role === "Tenant Owner"} aria-label={`Aktifkan ${u.name}`} onCheckedChange={(v) => { const r = updateUser(u.id, { active: v }); r.ok ? toast.success(v ? "Akun diaktifkan" : "Akun dinonaktifkan; sesi login dicabut") : toast.error(r.message); }} /> },
        ]} />
      <Section title="Pemisahan data tenant">
        <ul className="list-disc pl-5 text-sm text-ink-muted"><li>Setiap query di backend difilter dengan <span className="font-mono">tenantId</span> dari sesi login, bukan dari parameter URL.</li><li>Freelancer hanya melihat booking yang ditugaskan dan folder Foto Mentah/Hasil Editing; tidak pernah bukti pembayaran.</li><li>Pelanggan mengakses progres lewat token tracking acak yang bisa dicabut — bukan Booking ID.</li></ul>
      </Section>
      <Dialog open={inv} onOpenChange={setInv}>
        <DialogContent size="md" title="Undang Tenant Admin" footer={<><Button variant="ghost" onClick={() => setInv(false)}>Batal</Button><Button variant="primary" onClick={() => { const r = inviteUser(f.name, f.email, f.perms); r.ok ? (toast.success(r.message), setInv(false), setF({ ...f, name: "", email: "" })) : toast.error(r.message); }}>Undang</Button></>}>
          <div className="flex flex-col gap-3">
            <Field label="Nama">{(p) => <Input {...p} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
            <Field label="Email" required>{(p) => <Input {...p} type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />}</Field>
            <Field label="Hak akses">{(p) => <Combobox {...p} multiple value={f.perms} onChange={(v) => setF({ ...f, perms: v })} options={PERMS.map(([k, l]) => ({ value: k, label: l }))} />}</Field>
          </div>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
