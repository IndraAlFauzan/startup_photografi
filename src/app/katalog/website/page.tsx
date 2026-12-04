"use client";
import * as React from "react";
import { toast } from "sonner";
import { ExternalLink, EyeOff, Star } from "lucide-react";
import { Tabs, TabList, TabPanel } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/misc";
import { StatusBadge } from "@/components/ui/status-badge";
import { useQuery } from "@/lib/query";
import { dateTime } from "@/lib/format";
import { Page, PageHeader } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Switch } from "@/components/ui/checkbox";
import { useDB } from "@/data/store";
import { moderateReview, saveSettings } from "@/data/actions";
import { rupiah } from "@/lib/format";

export default function Website() {
  const { db } = useDB();
  const [w, setW] = React.useState(db.settings.website);
  const biz = db.settings.business;
  const dirty = JSON.stringify(w) !== JSON.stringify(db.settings.website);
  const pkgs = db.packages.filter((p) => p.active && !p.eventId).slice(0, 3);
  const cities = db.regions.filter((r) => r.active).length;
  const q = useQuery();
  const tab = q.get("tab", "konten");
  const reviews = db.reviews ?? [];
  const pendingCount = reviews.filter((r) => r.status === "pending").length;
  return (
    <Page>
      <PageHeader title="Website" description={`Konten halaman booking publik di ${biz.domain}. Paket, lokasi, dan portfolio diambil langsung dari katalog.`} actions={<Button variant="ghost" onClick={() => window.open("/site", "_blank", "noopener")}><ExternalLink />Buka website</Button>} />
      <Tabs value={tab} onValueChange={(v) => q.set({ tab: v === "konten" ? null : v })}>
      <TabList variant="underline" items={[{ value: "konten", label: "Konten" }, { value: "ulasan", label: "Ulasan pelanggan", count: pendingCount }]} />
      <TabPanel value="ulasan" className="mt-4 outline-none"><Reviews /></TabPanel>
      <TabPanel value="konten" className="mt-4 outline-none">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="flex flex-col gap-4">
          <Field label="Judul utama">{(p) => <Input {...p} value={w.headline} onChange={(e) => setW({ ...w, headline: e.target.value })} />}</Field>
          <Field label="Subjudul">{(p) => <Textarea {...p} value={w.subheadline} onChange={(e) => setW({ ...w, subheadline: e.target.value })} />}</Field>
          <Field label="Tentang kami">{(p) => <Textarea {...p} value={w.about} onChange={(e) => setW({ ...w, about: e.target.value })} />}</Field>
          <Field label="Teks tombol utama">{(p) => <Input {...p} value={w.cta} onChange={(e) => setW({ ...w, cta: e.target.value })} />}</Field>
          <Field label="Kebijakan singkat di checkout">{(p) => <Input {...p} value={w.policy} onChange={(e) => setW({ ...w, policy: e.target.value })} />}</Field>
          <label className="flex items-center justify-between text-sm">Tampilkan harga paket<Switch checked={w.showPrices} onCheckedChange={(v) => setW({ ...w, showPrices: v })} /></label>
          <div className="flex gap-2"><Button variant="primary" disabled={!dirty} onClick={() => { const r = saveSettings("website", w); r.ok ? toast.success("Konten website disimpan") : toast.error(r.message); }}>Simpan</Button><Button variant="ghost" disabled={!dirty} onClick={() => setW(db.settings.website)}>Batalkan perubahan</Button></div>
        </div>
        <div className="overflow-hidden rounded-xl border border-line" aria-label="Pratinjau website">
          <div className="flex items-center gap-1.5 border-b border-line bg-sunken px-3 py-2"><span className="size-2 rounded-full bg-line-strong" /><span className="size-2 rounded-full bg-line-strong" /><span className="size-2 rounded-full bg-line-strong" /><span className="ml-2 font-mono text-2xs text-ink-muted">{biz.domain}</span></div>
          <div className="flex flex-col gap-4 bg-surface p-6">
            <div className="text-xs font-semibold" style={{ color: biz.accent }}>{biz.name}</div>
            <h2 className="text-2xl font-semibold leading-tight">{w.headline}</h2>
            <p className="text-sm text-ink-muted">{w.subheadline}</p>
            <span className="inline-flex w-fit rounded-md px-3 py-2 text-sm font-medium text-white" style={{ background: biz.accent }}>{w.cta}</span>
            <div className="grid grid-cols-3 gap-2">{pkgs.map((p) => <div key={p.id} className="rounded-md border border-line p-2 text-xs"><div className="font-medium">{p.name}</div>{w.showPrices ? <div className="text-ink-muted">mulai {rupiah(Math.min(...p.locations.map((l) => l.price)))}</div> : null}</div>)}</div>
            <p className="text-xs text-ink-muted">{w.about} Tersedia di {cities} kota.</p>
            <p className="rounded-md bg-sunken px-3 py-2 text-xs">{w.policy}</p>
          </div>
        </div>
      </div>
      </TabPanel>
      </Tabs>
    </Page>
  );
}

/** Moderasi ulasan: hanya ulasan dari pelanggan yang fotonya sudah dikirim, dan hanya yang disetujui tampil di website. */
function Reviews() {
  const { db, ix } = useDB();
  const list = db.reviews ?? [];
  const [reply, setReply] = React.useState<Record<string, string>>({});
  if (!list.length) return <EmptyState title="Belum ada ulasan">Ulasan dikirim pelanggan dari halaman tracking setelah foto diterima. Bagian testimoni di website tetap tersembunyi sampai ada ulasan yang disetujui.</EmptyState>;
  return (
    <div className="flex flex-col gap-3">
      {list.map((r) => { const b = ix.booking.get(r.bookingId); const c = ix.customer.get(r.customerId); return (
        <div key={r.id} className="rounded-lg border border-line p-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex gap-0.5 text-warning" aria-label={`${r.rating} bintang`}>{Array.from({ length: 5 }, (_, i) => <Star key={i} className={i < r.rating ? "size-4 fill-current" : "size-4 opacity-25"} />)}</span>
            <span className="font-medium">{c?.name}</span><span className="font-mono text-xs text-ink-muted">{r.bookingId}</span>{b ? <span className="text-xs text-ink-muted">{ix.pkg.get(b.packageId)!.name}</span> : null}
            <span className="ml-auto text-xs text-ink-muted">{dateTime(r.at)} WIB</span>
            <StatusBadge tone={r.status === "approved" ? "success" : r.status === "pending" ? "warning" : "neutral"}>{r.status === "approved" ? "Tampil" : r.status === "pending" ? "Menunggu" : "Disembunyikan"}</StatusBadge>
          </div>
          <p className="mt-2 text-sm">{r.text || <span className="text-ink-muted">(tanpa komentar)</span>}</p>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <Field label="Balasan publik (opsional)" className="min-w-[260px] flex-1">{(p) => <Input {...p} value={reply[r.id] ?? r.reply ?? ""} onChange={(e) => setReply({ ...reply, [r.id]: e.target.value })} />}</Field>
            <Button variant="primary" onClick={() => { const x = moderateReview(r.id, "approved", reply[r.id] ?? r.reply ?? ""); x.ok ? toast.success(x.message) : toast.error(x.message); }}>{r.status === "approved" ? "Simpan" : "Tampilkan"}</Button>
            {r.status !== "hidden" ? <Button variant="ghost" onClick={() => { const x = moderateReview(r.id, "hidden"); x.ok ? toast.success(x.message) : toast.error(x.message); }}><EyeOff />Sembunyikan</Button> : null}
          </div>
        </div>
      ); })}
    </div>
  );
}
