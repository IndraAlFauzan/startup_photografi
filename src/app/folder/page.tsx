"use client";
import * as React from "react";
import { toast } from "sonner";
import { FolderOpen, RefreshCw, ShieldCheck, X, Lock } from "lucide-react";
import * as D from "@radix-ui/react-dialog";
import { Page, PageHeader, Toolbar, SearchInput, StatStrip } from "@/components/app/page";
import { GeoFilterBar, useGeoFilter } from "@/components/app/filters";
import { BookingRef, SimTag } from "@/components/app/bits";
import { BulkDialog } from "@/components/app/bulk-dialog";
import { AsyncButton } from "@/components/app/booking-drawer";
import { BulkBar } from "@/components/app/views";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Combobox } from "@/components/ui/combobox";
import { StatusOf } from "@/components/ui/status-badge";
import { Tabs, TabList, TabPanel } from "@/components/ui/tabs";
import { useDB, useNow, getIndex } from "@/data/store";
import { retryFolder, syncFolder, fixFolderPermission, type BulkCheck } from "@/data/actions";
import { useQuery, useQueryText } from "@/lib/query";
import { folderMeta } from "@/lib/status";
import type { Folder, FolderStatus } from "@/domain/types";
import { relative } from "@/lib/format";

export default function FolderPage() {
  const { db, ix } = useDB();
  const t = useNow();
  const q = useQuery();
  const st = q.getList("status");
  const [text, setText] = useQueryText("q");
  const geo = useGeoFilter();
  const [sel, setSel] = React.useState<Set<string>>(new Set());
  const [bulk, setBulk] = React.useState<null | "retry" | "sync">(null);
  const [open, setOpen] = React.useState<string | null>(null);
  const sl = (q.get("q") || "").toLowerCase();
  const rows = React.useMemo(() => db.folders.filter((f) => { const b = ix.booking.get(f.bookingId)!; return geo.match(b, ix) && (!st.length || st.includes(f.status)) && (!sl || f.bookingId.toLowerCase().includes(sl) || f.path.toLowerCase().includes(sl)); }), [db, ix, st.join(), sl, geo.match]); // eslint-disable-line react-hooks/exhaustive-deps
  const count = (s: FolderStatus) => db.folders.filter((f) => f.status === s).length;
  const ids = Array.from(sel);
  return (
    <Page>
      <PageHeader title="Folder Foto" description="Satu folder Google Drive per booking: Provinsi/Kota/Lokasi/Tahun/Bulan/Tanggal/Booking. Hak akses mengikuti penugasan; bukti pembayaran hanya untuk admin." actions={<SimTag />}>
        <StatStrip items={[{ label: "Siap", value: count("ok"), onClick: () => q.set({ status: "ok" }) }, { label: "Gagal dibuat", value: count("failed"), tone: count("failed") ? "danger" : undefined, onClick: () => q.set({ status: "failed" }) }, { label: "Masalah akses", value: count("permission"), tone: count("permission") ? "warning" : undefined, onClick: () => q.set({ status: "permission" }) }, { label: "Belum sinkron", value: count("sync_stale"), onClick: () => q.set({ status: "sync_stale" }) }]} />
        <Toolbar>
          <SearchInput value={text} onChange={setText} placeholder="Cari booking atau path" />
          <Combobox multiple label="Status" value={st} onChange={(v) => q.set({ status: v })} options={Object.entries(folderMeta).map(([k, m]) => ({ value: k, label: m.label }))} />
          <GeoFilterBar showEvent={false} />
        </Toolbar>
      </PageHeader>
      <BulkBar count={sel.size} onClear={() => setSel(new Set())}>
        <Button size="sm" onClick={() => setBulk("retry")}><RefreshCw />Buat ulang yang gagal</Button>
        <Button size="sm" onClick={() => setBulk("sync")}><RefreshCw />Sinkronkan</Button>
      </BulkBar>
      <DataTable<Folder> label="Folder Drive" rows={rows} getId={(f) => f.bookingId} selection={sel} onSelectionChange={setSel} onRowClick={(f) => setOpen(f.bookingId)} activeId={open} storageKey="folder"
        initialSort={{ id: "st", dir: "asc" }} rowTone={(f) => (f.status === "failed" ? "danger" : undefined)}
        columns={[
          { id: "bk", header: "Booking", cell: (f) => <BookingRef id={f.bookingId} />, sort: (f) => f.bookingId, hideable: false },
          { id: "c", header: "Pelanggan", cell: (f) => ix.customer.get(ix.booking.get(f.bookingId)!.customerId)!.name },
          { id: "path", header: "Path", cell: (f) => <span className="block max-w-[360px] truncate font-mono text-2xs text-ink-muted" title={f.path}>{f.path.split("/").slice(2, 7).join(" / ")}</span> },
          { id: "st", header: "Status", cell: (f) => <StatusOf meta={folderMeta[f.status]} />, sort: (f) => ["failed", "permission", "sync_stale", "pending", "ok"].indexOf(f.status) },
          { id: "raw", header: "Mentah", align: "right", cell: (f) => f.counts.raw, sort: (f) => f.counts.raw },
          { id: "ed", header: "Hasil edit", align: "right", cell: (f) => f.counts.edited, sort: (f) => f.counts.edited },
          { id: "sh", header: "Pelanggan", cell: (f) => (f.shared.customer ? "Bisa akses" : <span className="text-ink-subtle">Belum</span>) },
          { id: "sync", header: "Sinkron", cell: (f) => <span className="text-ink-muted">{relative(f.lastSync, t)}</span>, sort: (f) => f.lastSync },
          { id: "act", header: "", hideable: false, cell: (f) => f.status === "failed" ? <AsyncButton size="sm" label="Buat ulang" icon={<RefreshCw />} run={() => retryFolder(f.bookingId)} /> : f.status === "permission" ? <AsyncButton size="sm" label="Perbaiki akses" icon={<ShieldCheck />} run={() => fixFolderPermission(f.bookingId)} /> : f.status === "sync_stale" ? <AsyncButton size="sm" label="Sinkronkan" icon={<RefreshCw />} run={() => syncFolder(f.bookingId)} /> : null },
        ]} />
      <BulkDialog open={bulk !== null} onOpenChange={(o) => { if (!o) { setBulk(null); setSel(new Set()); } }} title={bulk === "retry" ? "Buat ulang folder gagal" : "Sinkronkan folder"} description="Memakai adapter Drive simulasi." confirmLabel={bulk === "retry" ? "Buat ulang" : "Sinkronkan"} deps={[bulk, ids.join()]}
        check={(): BulkCheck => { const out: BulkCheck = { valid: [], invalid: [] }; ids.forEach((id) => { const f = getIndex().folder.get(id)!; if (bulk === "retry" && f.status !== "failed") out.invalid.push({ id, label: id, reason: "Folder tidak dalam status gagal" }); else if (bulk === "sync" && f.status === "failed") out.invalid.push({ id, label: id, reason: "Folder belum ada di Drive" }); else out.valid.push({ id, label: id }); }); return out; }}
        apply={async (v) => { const fn = bulk === "retry" ? retryFolder : syncFolder; const rs = await Promise.all(v.map(async (id) => [id, await fn(id)] as const)); return { done: rs.filter(([, r]) => r.ok).map(([id]) => id), failed: rs.filter(([, r]) => !r.ok).map(([id, r]) => ({ id, reason: r.message })) }; }} />
      {open ? <FolderSheet id={open} onClose={() => setOpen(null)} /> : null}
    </Page>
  );
}

/** Isi folder dengan thumbnail yang baru dirender saat terlihat (lazy). File disimulasikan dari jumlah di Drive. */
function FolderSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { ix } = useDB();
  const f = ix.folder.get(id)!;
  const b = ix.booking.get(id)!;
  const subs = [["payment", "01. Bukti Pembayaran", "Admin saja — tidak pernah dibagikan ke freelancer"], ["customer", "02. File dari Pelanggan", "Admin & pelanggan"], ["raw", "03. Foto Mentah", "Admin & fotografer/editor yang ditugaskan"], ["edited", "04. Hasil Editing", f.shared.customer ? "Admin, editor & pelanggan" : "Admin & editor (belum dibagikan ke pelanggan)"]] as const;
  return (
    <D.Root open onOpenChange={(o) => !o && onClose()} modal={false}>
      <D.Portal>
        <D.Content aria-describedby={undefined} onInteractOutside={(e) => e.preventDefault()} className="fixed inset-y-0 right-0 z-[55] flex w-full max-w-[640px] flex-col border-l border-line bg-surface shadow-overlay outline-none data-[state=open]:animate-drawer-in">
          <div className="flex items-start gap-3 border-b border-line px-5 py-4">
            <FolderOpen className="mt-0.5 size-4 text-ink-subtle" />
            <div className="min-w-0 flex-1"><D.Title className="text-md font-semibold">{id} · {ix.customer.get(b.customerId)!.name}</D.Title><p className="break-all font-mono text-2xs text-ink-muted">{f.path}</p></div>
            <StatusOf meta={folderMeta[f.status]} />
            <IconButton label="Tutup" icon={<X />} onClick={onClose} />
          </div>
          <Tabs defaultValue="raw" className="flex min-h-0 flex-1 flex-col">
            <div className="px-5"><TabList variant="underline" items={subs.map(([k, l]) => ({ value: k, label: l.slice(4), count: f.counts[k] }))} /></div>
            {subs.map(([k, l, who]) => (
              <TabPanel key={k} value={k} className="min-h-0 flex-1 overflow-y-auto px-5 py-4 outline-none">
                <p className="mb-3 flex items-center gap-1.5 text-xs text-ink-muted"><Lock className="size-3" />{who}</p>
                {f.status === "failed" ? <p className="text-sm text-danger-fg">Folder belum ada di Drive. {f.error}</p> : f.counts[k] === 0 ? <p className="py-10 text-center text-sm text-ink-muted">{l} masih kosong.</p> : <LazyGrid n={f.counts[k]} prefix={k === "edited" ? `${id}_edit` : k === "raw" ? `DSC` : k === "payment" ? `bukti-${id}` : "upload"} seed={id + k} />}
              </TabPanel>
            ))}
          </Tabs>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

function LazyGrid({ n, prefix, seed }: { n: number; prefix: string; seed: string }) {
  const [limit, setLimit] = React.useState(48);
  return (
    <>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">{Array.from({ length: Math.min(n, limit) }, (_, i) => <Thumb key={i} name={`${prefix}_${String(i + 1).padStart(4, "0")}.jpg`} seed={seed + i} />)}</ul>
      {n > limit ? <div className="mt-3 flex justify-center"><Button onClick={() => setLimit((l) => l + 48)}>Muat 48 lagi ({n - limit} tersisa)</Button></div> : null}
    </>
  );
}
function Thumb({ name, seed }: { name: string; seed: string }) {
  const ref = React.useRef<HTMLLIElement>(null);
  const [vis, setVis] = React.useState(false);
  React.useEffect(() => { const el = ref.current; if (!el) return; const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setVis(true); io.disconnect(); } }, { rootMargin: "200px" }); io.observe(el); return () => io.disconnect(); }, []);
  let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <li ref={ref} className="overflow-hidden rounded-md border border-line">
      <div className="aspect-[4/3]" style={vis ? { background: `linear-gradient(${h % 360}deg, hsl(${h % 360} 25% 72%), hsl(${(h >> 3) % 360} 30% 55%))` } : { background: "var(--sunken)" }} aria-hidden />
      <div className="truncate px-1.5 py-1 font-mono text-2xs text-ink-muted">{name}</div>
    </li>
  );
}
