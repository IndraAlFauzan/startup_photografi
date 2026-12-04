"use client";
/**
 * Alur aman untuk tindakan massal:
 * validasi → tinjau (valid / tidak valid + alasan) → konfirmasi → validasi ulang saat menyimpan → hasil → audit (di actions).
 */
import * as React from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { BulkCheck, BulkResult } from "@/data/actions";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: React.ReactNode;
  /** Dipanggil ulang setiap kali `deps` berubah (mis. status tujuan dipilih). */
  check: () => BulkCheck;
  apply: (validIds: string[]) => BulkResult | Promise<BulkResult>;
  confirmLabel: string;
  danger?: boolean;
  children?: React.ReactNode; // opsi tambahan (pilih status, label, dll.)
  deps?: unknown[];
  onDone?: (r: BulkResult) => void;
};

export function BulkDialog({ open, onOpenChange, title, description, check, apply, confirmLabel, danger, children, deps = [], onDone }: Props) {
  const [phase, setPhase] = React.useState<"review" | "running" | "result">("review");
  const [result, setResult] = React.useState<BulkResult | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const chk = React.useMemo(() => (open ? check() : { valid: [], invalid: [] }), [open, ...deps]);
  React.useEffect(() => { if (open) { setPhase("review"); setResult(null); } }, [open]);
  const run = async () => {
    setPhase("running");
    const r = await apply(chk.valid.map((v) => v.id));
    setResult(r);
    setPhase("result");
    onDone?.(r);
    if (r.done.length) toast.success(`${r.done.length} berhasil diproses${r.failed.length ? `, ${r.failed.length} gagal` : ""}`);
    else toast.error("Tidak ada yang berhasil diproses");
  };
  return (
    <Dialog open={open} onOpenChange={(o) => phase !== "running" && onOpenChange(o)}>
      <DialogContent size="md" title={title} description={description} persistent={phase === "running"}
        footer={phase === "result" ? <Button onClick={() => onOpenChange(false)}>Tutup</Button> : (
          <>
            <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={phase === "running"}>Batal</Button>
            <Button variant={danger ? "danger" : "primary"} disabled={!chk.valid.length || phase === "running"} onClick={run}>
              {phase === "running" ? <Loader2 className="animate-spin" /> : null}
              {confirmLabel} {chk.valid.length ? `(${chk.valid.length})` : ""}
            </Button>
          </>
        )}>
        <div className="flex flex-col gap-4 pb-1">
          {phase === "review" && children ? <div className="flex flex-col gap-3">{children}</div> : null}
          {phase !== "result" ? (
            <>
              <ResultList title={`Bisa diproses (${chk.valid.length})`} tone="ok" items={chk.valid.map((v) => ({ label: v.label }))} />
              {chk.invalid.length ? <ResultList title={`Tidak bisa diproses (${chk.invalid.length})`} tone="bad" items={chk.invalid.map((v) => ({ label: v.label, reason: v.reason }))} /> : null}
              {phase === "review" && chk.valid.length ? <p className="text-xs text-ink-muted">Setiap item divalidasi ulang tepat sebelum disimpan. Item yang berubah sejak ditinjau akan dilewati dengan alasan.</p> : null}
            </>
          ) : result ? (
            <>
              <ResultList title={`Berhasil (${result.done.length})`} tone="ok" items={result.done.map((id) => ({ label: id }))} />
              {result.failed.length ? <ResultList title={`Gagal (${result.failed.length})`} tone="bad" items={result.failed.map((f) => ({ label: f.id, reason: f.reason }))} /> : null}
              <p className="text-xs text-ink-muted">Hasil tercatat di Log Aktivitas.</p>
            </>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ResultList({ title, items, tone }: { title: string; items: { label: string; reason?: string }[]; tone: "ok" | "bad" }) {
  const Icon = tone === "ok" ? CheckCircle2 : XCircle;
  return (
    <div>
      <div className={cn("mb-1.5 flex items-center gap-1.5 text-xs font-semibold", tone === "ok" ? "text-success-fg" : "text-danger-fg")}><Icon className="size-3.5" aria-hidden />{title}</div>
      {items.length ? (
        <ul className="max-h-48 overflow-auto rounded-md border border-line text-sm">
          {items.map((it, i) => (
            <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-line px-3 py-1.5 last:border-b-0">
              <span className="truncate">{it.label}</span>
              {it.reason ? <span className="text-xs text-danger-fg">{it.reason}</span> : null}
            </li>
          ))}
        </ul>
      ) : <p className="text-xs text-ink-muted">Tidak ada.</p>}
    </div>
  );
}
