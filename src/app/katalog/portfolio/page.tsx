"use client";
import * as React from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Plus, Pencil } from "lucide-react";
import { Page, PageHeader } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Combobox } from "@/components/ui/combobox";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Switch } from "@/components/ui/checkbox";
import { StatusBadge } from "@/components/ui/status-badge";
import { useDB } from "@/data/store";
import { savePortfolio, moveCollection } from "@/data/actions";
import type { PortfolioCollection, ServiceType } from "@/domain/types";

const CATS: ServiceType[] = ["Wisuda", "Prewedding", "Wedding", "Couple", "Family", "Personal", "Event", "Corporate"];
const hue = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

export default function Portfolio() {
  const { db } = useDB();
  const [edit, setEdit] = React.useState<PortfolioCollection | null>(null);
  const list = db.portfolio.slice().sort((a, b) => a.order - b.order);
  return (
    <Page>
      <PageHeader title="Portfolio" description="Koleksi karya yang tampil di website booking, berurutan sesuai daftar ini. Foto disimpan di Google Drive (simulasi)." actions={<Button variant="primary" onClick={() => setEdit({ id: `pf-${db.portfolio.length + 1}`, title: "", category: "Wisuda", description: "", photos: 0, cover: "", status: "Draft", order: db.portfolio.length })}><Plus />Koleksi baru</Button>} />
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {list.map((p, i) => (
          <li key={p.id} className="flex flex-col overflow-hidden rounded-lg border border-line">
            <div className="aspect-[4/3]" style={{ background: `linear-gradient(135deg, hsl(${hue(p.id)} 28% 70%), hsl(${(hue(p.id) + 40) % 360} 32% 48%))` }} role="img" aria-label={`Sampul ${p.title}`} />
            <div className="flex flex-1 flex-col gap-1 p-3">
              <div className="flex items-start gap-2"><span className="flex-1 font-medium">{p.title}</span><StatusBadge tone={p.status === "Published" ? "success" : "neutral"}>{p.status === "Published" ? "Tayang" : "Draf"}</StatusBadge></div>
              <p className="line-clamp-2 text-xs text-ink-muted">{p.description}</p>
              <p className="text-xs text-ink-subtle">{p.category} · {p.photos} foto</p>
              <div className="mt-auto flex items-center gap-1 pt-2">
                <IconButton size="sm" label="Naikkan urutan" icon={<ArrowUp />} disabled={i === 0} onClick={() => moveCollection(p.id, -1)} />
                <IconButton size="sm" label="Turunkan urutan" icon={<ArrowDown />} disabled={i === list.length - 1} onClick={() => moveCollection(p.id, 1)} />
                <Switch className="ml-auto" checked={p.status === "Published"} aria-label="Tayangkan" onCheckedChange={(v) => { savePortfolio({ ...p, status: v ? "Published" : "Draft" }); toast.success(v ? "Koleksi tayang di website" : "Koleksi disembunyikan"); }} />
                <Button size="sm" variant="ghost" onClick={() => setEdit({ ...p })}><Pencil />Ubah</Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {edit ? (
        <Dialog open onOpenChange={(o) => !o && setEdit(null)}>
          <DialogContent size="md" title={edit.title || "Koleksi baru"} footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Batal</Button><Button variant="primary" onClick={() => { const r = savePortfolio(edit); r.ok ? (toast.success(r.message), setEdit(null)) : toast.error(r.message); }}>Simpan</Button></>}>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Judul" className="col-span-2" required>{(p) => <Input {...p} value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />}</Field>
              <Field label="Kategori">{(p) => <Combobox {...p} value={edit.category} onChange={(v) => setEdit({ ...edit, category: v as ServiceType })} options={CATS.map((c) => ({ value: c, label: c }))} />}</Field>
              <Field label="Jumlah foto di folder">{(p) => <Input {...p} inputMode="numeric" value={edit.photos} onChange={(e) => setEdit({ ...edit, photos: Number(e.target.value.replace(/\D/g, "")) })} />}</Field>
              <Field label="Deskripsi" className="col-span-2">{(p) => <Textarea {...p} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />}</Field>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </Page>
  );
}
