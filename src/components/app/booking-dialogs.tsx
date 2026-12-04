"use client";
import * as React from "react";
import { toast } from "sonner";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import { Callout } from "@/components/ui/callout";
import { BulkDialog } from "./bulk-dialog";
import { cancelAssignment, applyTransition, assign, cancelBooking, checkTransition, recordManualPayment, reschedule, autoAssignCheck, applyAutoAssign, addTag, setPriority, sendPaymentReminder, type BulkCheck } from "@/data/actions";
import { getDB, getIndex, now, useDB } from "@/data/store";
import { recommend, validateReschedule, outstanding, WORK_FLOW, WORK_LABEL } from "@/domain/rules";
import type { WorkStatus } from "@/domain/types";
import { TZ_LABEL } from "@/domain/types";
import { localToUtc } from "@/data/seed";
import { rupiah, ymdIn, timeLabel } from "@/lib/format";

export function StatusDialog({ ids, open, onOpenChange, initial, onDone }: { ids: string[]; open: boolean; onOpenChange: (o: boolean) => void; initial?: WorkStatus; onDone?: () => void }) {
  const [to, setTo] = React.useState<WorkStatus>(initial ?? "editing");
  React.useEffect(() => { if (open && initial) setTo(initial); }, [open, initial]);
  const [notify, setNotify] = React.useState(true);
  const [frozen, setFrozen] = React.useState(ids);
  React.useEffect(() => { if (open) setFrozen(ids); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <BulkDialog open={open} onOpenChange={onOpenChange} title={frozen.length > 1 ? `Ubah status ${frozen.length} booking` : `Ubah status ${frozen[0] ?? ""}`}
      check={() => checkTransition(ids, to)} deps={[to, ids.join()]} apply={(v) => applyTransition(v, to, notify)} confirmLabel="Ubah status" onDone={() => onDone?.()}>
      <Field label="Status tujuan">{(p) => <Combobox {...p} value={to} onChange={(v) => setTo(v as WorkStatus)} options={WORK_FLOW.map((s) => ({ value: s, label: WORK_LABEL[s] }))} />}</Field>
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={notify} onCheckedChange={(c) => setNotify(!!c)} />Kirim notifikasi WhatsApp otomatis sesuai aturan yang aktif</label>
    </BulkDialog>
  );
}

export function AutoAssignDialog({ ids, open, onOpenChange, onDone }: { ids: string[]; open: boolean; onOpenChange: (o: boolean) => void; onDone?: () => void }) {
  const picks = React.useRef<Record<string, string>>({});
  return (
    <BulkDialog open={open} onOpenChange={onOpenChange} title={`Tugaskan otomatis (${ids.length} sesi)`}
      description="Sistem memilih freelancer yang tersedia: sesuai wilayah layanan, keahlian, kapasitas harian, jeda perjalanan, dan tanpa bentrok."
      check={() => { const r = autoAssignCheck(ids); picks.current = r.picks; return r; }} deps={[ids.join()]}
      apply={(v) => applyAutoAssign(Object.fromEntries(v.map((id) => [id, picks.current[id]!])))} confirmLabel="Kirim penawaran" onDone={() => onDone?.()} />
  );
}

export function TagDialog({ ids, open, onOpenChange, onDone }: { ids: string[]; open: boolean; onOpenChange: (o: boolean) => void; onDone?: () => void }) {
  const [tag, setTag] = React.useState("VIP");
  const check = (): BulkCheck => ({ valid: ids.map((id) => ({ id, label: id })), invalid: [] });
  return (
    <BulkDialog open={open} onOpenChange={onOpenChange} title="Tambah label" check={check} deps={[ids.join()]} apply={(v) => addTag(v, tag)} confirmLabel="Tambah label" onDone={() => onDone?.()}>
      <Field label="Label">{(p) => <Combobox {...p} value={tag} onChange={setTag} options={["VIP", "Repeat", "Keluarga besar", "Butuh MUA", "Komplain", "Rekonsiliasi"].map((t) => ({ value: t, label: t }))} />}</Field>
    </BulkDialog>
  );
}

export function PriorityDialog({ ids, open, onOpenChange, onDone }: { ids: string[]; open: boolean; onOpenChange: (o: boolean) => void; onDone?: () => void }) {
  const check = (): BulkCheck => {
    const ix = getIndex();
    const out: BulkCheck = { valid: [], invalid: [] };
    ids.forEach((id) => { const b = ix.booking.get(id)!; if (b.exception) out.invalid.push({ id, label: id, reason: "Booking tidak aktif" }); else if (b.status === "delivered") out.invalid.push({ id, label: id, reason: "Foto sudah dikirim" }); else out.valid.push({ id, label: `${id} · ${ix.customer.get(b.customerId)!.name}` }); });
    return out;
  };
  return <BulkDialog open={open} onOpenChange={onOpenChange} title="Tandai prioritas editing" check={check} deps={[ids.join()]} apply={(v) => setPriority(v, true)} confirmLabel="Tandai prioritas" onDone={() => onDone?.()} />;
}

export function ReminderDialog({ ids, open, onOpenChange, onDone }: { ids: string[]; open: boolean; onOpenChange: (o: boolean) => void; onDone?: () => void }) {
  const check = (): BulkCheck => {
    const ix = getIndex();
    const out: BulkCheck = { valid: [], invalid: [] };
    ids.forEach((id) => { const b = ix.booking.get(id)!; const rest = outstanding(ix, b); if (b.exception) out.invalid.push({ id, label: id, reason: "Booking tidak aktif" }); else if (rest <= 0) out.invalid.push({ id, label: id, reason: "Sudah lunas" }); else out.valid.push({ id, label: `${id} · sisa ${rupiah(rest)}` }); });
    return out;
  };
  return <BulkDialog open={open} onOpenChange={onOpenChange} title="Kirim pengingat pelunasan" description="Memakai template otomatis “Pengingat pelunasan”. Pengingat yang sama tidak dikirim dua kali." check={check} deps={[ids.join()]} apply={sendPaymentReminder} confirmLabel="Kirim pengingat" onDone={() => onDone?.()} />;
}

export function RescheduleDialog({ id, open, onOpenChange }: { id: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  useDB();
  const ix = getIndex();
  const b = ix.booking.get(id)!;
  const loc = ix.loc.get(b.locationId)!;
  const tz = ix.region.get(loc.regionId)!.tz;
  const [date, setDate] = React.useState(ymdIn(b.start, tz));
  const [time, setTime] = React.useState(timeLabel(b.start, tz).replace(".", ":"));
  const [agreed, setAgreed] = React.useState(false);
  React.useEffect(() => { if (open) { setDate(ymdIn(b.start, tz)); setTime(timeLabel(b.start, tz).replace(".", ":")); setAgreed(false); } }, [open, b.start, tz]);
  const [hh, mm] = time.split(":").map(Number) as [number, number];
  const ms = date && time ? localToUtc(date, hh, mm, tz) : NaN;
  const same = ms === Date.parse(b.start);
  const v = Number.isFinite(ms) && !same ? validateReschedule(getDB(), ix, b, ms) : null;
  const past = Number.isFinite(ms) && ms < now();
  const save = () => {
    const r = reschedule(id, ms, agreed);
    if (r.ok) { toast.success(r.message); onOpenChange(false); } else toast.error(r.message, { description: r.problems?.join(" · ") });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" title={`Reschedule ${id}`} description={`Waktu dalam zona lokasi: ${loc.name} (${TZ_LABEL[tz]}). Tanggal pemesanan tidak berubah.`}
        footer={<><Button variant="ghost" onClick={() => onOpenChange(false)}>Batal</Button><Button variant="primary" disabled={!agreed || same || past || !v?.ok} onClick={save}>Simpan jadwal baru</Button></>}>
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label={`Tanggal (${TZ_LABEL[tz]})`}>{(p) => <Input {...p} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
            <Field label={`Jam mulai (${TZ_LABEL[tz]})`} hint={`Durasi ${b.durationMin} menit`}>{(p) => <Input {...p} type="time" step={900} value={time} onChange={(e) => setTime(e.target.value)} />}</Field>
          </div>
          {same ? <p className="text-sm text-ink-muted">Pilih tanggal atau jam yang berbeda.</p> : past ? <Callout tone="danger" title="Jadwal sudah lewat" /> : v ? (v.ok ? <Callout tone="success" title="Jadwal tersedia">Lokasi dan fotografer tidak bentrok, termasuk jeda perjalanan.</Callout> : <Callout tone="danger" title="Belum bisa disimpan"><ul className="list-disc pl-4">{v.problems.map((p) => <li key={p}>{p}</li>)}</ul></Callout>) : null}
          <label className="flex items-start gap-2 text-sm"><Checkbox className="mt-0.5" checked={agreed} onCheckedChange={(c) => setAgreed(!!c)} /><span>Pelanggan sudah menyetujui jadwal baru ini. <span className="text-ink-muted">Pelanggan dan fotografer akan menerima pemberitahuan otomatis.</span></span></label>
          {b.reschedules.length ? <p className="text-xs text-ink-muted">Sudah dijadwalkan ulang {b.reschedules.length}×. Riwayat ada di tab Sesi.</p> : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AssignDialog({ id, role, open, onOpenChange, replace }: { id: string; role: "photographer" | "editor"; open: boolean; onOpenChange: (o: boolean) => void; replace?: string }) {
  const { db, ix } = useDB();
  const b = ix.booking.get(id)!;
  const [pick, setPick] = React.useState<string>("");
  React.useEffect(() => { if (open) setPick(""); }, [open]);
  const cands = React.useMemo(() => (open ? recommend(db, ix, b, role).filter((c) => !replace || c.f.id !== db.assignments.find((a) => a.id === replace)?.freelancerId) : []), [open, db, ix, b, role, replace]);
  const best = cands.find((c) => c.available);
  const options = cands.slice(0, 80).map((c) => ({
    value: c.f.id, label: c.f.name, keywords: ix.region.get(c.f.regionId)!.city, disabled: c.available ? false as const : c.reason!,
    group: c.available ? (c === best ? "Rekomendasi" : "Tersedia") : "Tidak tersedia",
    hint: role === "photographer" ? `${c.sessionsThatDay}/${c.f.maxSessionsPerDay} sesi` : `${c.editingLoad}/${c.f.maxEditing} editing`,
    sub: `${ix.region.get(c.f.regionId)!.city} · ${c.distance} · tepat waktu ${(c.f.onTimeRate * 100).toFixed(0)}%`,
  }));
  const save = () => { if (replace) { const c = cancelAssignment(replace, "Diganti admin"); if (!c.ok) return toast.error(c.message); } const r = assign(id, pick, role); if (r.ok) { toast.success(r.message); onOpenChange(false); } else toast.error(r.message); };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" title={replace ? `Ganti fotografer · ${id}` : role === "photographer" ? `Tugaskan fotografer · ${id}` : `Alihkan editing · ${id}`}
        description={role === "photographer" ? "Diurutkan berdasarkan ketersediaan, jarak, kapasitas hari itu, dan ketepatan waktu. Fotografer otomatis menjadi editor bawaan." : "Editor bawaan adalah fotografer sesi. Mengalihkan editing memindahkan sebagian honor ke editor baru."}
        footer={<><Button variant="ghost" onClick={() => onOpenChange(false)}>Batal</Button>{best && !pick ? <Button onClick={() => setPick(best.f.id)}>Pakai rekomendasi</Button> : null}<Button variant="primary" disabled={!pick} onClick={save}>{role === "photographer" ? "Kirim penawaran" : "Alihkan editing"}</Button></>}>
        <div className="flex flex-col gap-3">
          <Field label={role === "photographer" ? "Fotografer" : "Editor"} hint={`${cands.filter((c) => c.available).length} tersedia dari ${cands.length} di wilayah ini`}>
            {(p) => <Combobox {...p} value={pick} onChange={setPick} options={options} placeholder="Cari nama atau kota…" searchPlaceholder="Cari nama atau kota…"
              renderOption={(o) => <span className="block min-w-0"><span className="block truncate">{o.label}</span><span className="block truncate text-xs text-ink-muted">{(o as unknown as { sub: string }).sub}</span></span>} />}
          </Field>
          {!best ? <Callout tone="warning" title="Tidak ada freelancer yang tersedia">Periksa cakupan wilayah freelancer atau ubah jadwal sesi.</Callout> : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function CancelDialog({ id, open, onOpenChange }: { id: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [reason, setReason] = React.useState("");
  const [refund, setRefund] = React.useState(false);
  const { db } = useDB();
  React.useEffect(() => { if (open) { setReason(""); setRefund(false); } }, [open]);
  const go = () => { const r = cancelBooking(id, reason, refund); if (r.ok) { toast.success(r.message); onOpenChange(false); } else toast.error(r.message); };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={`Batalkan ${id}?`} description="Penugasan freelancer ikut dibatalkan dan akses folder dicabut. Tindakan ini tercatat di log." footer={<><Button variant="ghost" onClick={() => onOpenChange(false)}>Kembali</Button><Button variant="danger" disabled={!reason.trim()} onClick={go}>Batalkan booking</Button></>}>
        <div className="flex flex-col gap-3">
          <Field label="Alasan pembatalan" required>{(p) => <Textarea {...p} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Mis. pelanggan sakit, acara diundur" />}</Field>
          <label className="flex items-start gap-2 text-sm"><Checkbox className="mt-0.5" checked={refund} onCheckedChange={(c) => setRefund(!!c)} /><span>Catat refund pembayaran <span className="block text-xs text-ink-muted">{db.settings.booking.cancellation}</span></span></label>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function PaymentDialog({ id, open, onOpenChange }: { id: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { ix } = useDB();
  const b = ix.booking.get(id)!;
  const rest = outstanding(ix, b);
  const [amount, setAmount] = React.useState(String(rest));
  const [note, setNote] = React.useState("");
  React.useEffect(() => { if (open) { setAmount(String(rest)); setNote(""); } }, [open, rest]);
  const go = () => { const r = recordManualPayment(id, Number(amount), "Transfer bank", note); if (r.ok) { toast.success(r.message); onOpenChange(false); } else toast.error(r.message); };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={`Catat pembayaran · ${id}`} description={`Sisa tagihan ${rupiah(rest)}. Gunakan hanya untuk dana yang sudah Anda cek di rekening.`} footer={<><Button variant="ghost" onClick={() => onOpenChange(false)}>Batal</Button><Button variant="primary" onClick={go}>Catat pembayaran</Button></>}>
        <div className="flex flex-col gap-3">
          <Field label="Nominal (Rp)">{(p) => <Input {...p} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} />}</Field>
          <Field label="Catatan" hint="Mis. nama pengirim & tanggal mutasi">{(p) => <Input {...p} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
