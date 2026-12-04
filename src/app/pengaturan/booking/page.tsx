"use client";
import { Page, PageHeader } from "@/components/app/page";
import { useSettingsForm, SettingRow } from "@/components/app/settings-form";
import { Input, Textarea } from "@/components/ui/field";
import { Switch } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";

export default function AturanBooking() {
  const { v, set, bar } = useSettingsForm("booking");
  return (
    <Page wide={false} className="gap-0">
      <PageHeader title="Aturan Booking" description="Berlaku untuk booking baru. Booking yang sudah ada menyimpan snapshot DP dan tenggatnya." />
      <div className="mt-4">
        <SettingRow title="DP minimum" desc="Persentase dari total yang dibayar saat checkout"><div className="flex items-center gap-2"><Input aria-label="DP persen" inputMode="numeric" className="w-24" value={v.dpPercent} onChange={(e) => set("dpPercent", Number(e.target.value.replace(/\D/g, "")) || 0)} /><span className="text-sm text-ink-muted">%</span></div></SettingRow>
        <SettingRow title="Batas waktu pembayaran reservasi" desc="Slot dikunci sementara selama ini; setelah lewat, reservasi kedaluwarsa. Pembayaran setelahnya masuk antrean rekonsiliasi."><Combobox aria-label="Batas reservasi" value={String(v.reservationMinutes)} onChange={(x) => set("reservationMinutes", Number(x))} options={[30, 60, 120, 180, 360, 720, 1440].map((m) => ({ value: String(m), label: m < 60 ? `${m} menit` : `${m / 60} jam` }))} className="w-48" /></SettingRow>
        <SettingRow title="Tenggat pelunasan" desc="Hari sebelum sesi (H-n)"><div className="flex items-center gap-2"><span className="text-sm text-ink-muted">H-</span><Input aria-label="Tenggat pelunasan" inputMode="numeric" className="w-20" value={v.finalDueDays} onChange={(e) => set("finalDueDays", Number(e.target.value.replace(/\D/g, "")) || 0)} /></div></SettingRow>
        <SettingRow title="Izinkan bayar lunas langsung"><Switch checked={v.allowFullPayment} onCheckedChange={(x) => set("allowFullPayment", x)} aria-label="Izinkan bayar lunas" /></SettingRow>
        <SettingRow title="Jeda minimum antar sesi di lokasi yang sama" desc="Dipakai deteksi konflik"><div className="flex items-center gap-2"><Input aria-label="Jeda minimum" inputMode="numeric" className="w-24" value={v.minGapMin} onChange={(e) => set("minGapMin", Number(e.target.value.replace(/\D/g, "")) || 0)} /><span className="text-sm text-ink-muted">menit</span></div></SettingRow>
        <SettingRow title="Kebijakan pembatalan" desc="Ditampilkan di checkout & invoice"><Textarea aria-label="Kebijakan pembatalan" value={v.cancellation} onChange={(e) => set("cancellation", e.target.value)} /></SettingRow>
        <SettingRow title="Kebijakan reschedule" desc="Reschedule di dashboard hanya butuh konfirmasi persetujuan pelanggan"><Textarea aria-label="Kebijakan reschedule" value={v.reschedule} onChange={(e) => set("reschedule", e.target.value)} /></SettingRow>
      </div>
      {bar}
    </Page>
  );
}
