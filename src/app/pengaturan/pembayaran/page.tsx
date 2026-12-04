"use client";
import { Page, PageHeader } from "@/components/app/page";
import { useSettingsForm, SettingRow } from "@/components/app/settings-form";
import { Input, Textarea } from "@/components/ui/field";
import { Switch } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import type { TxMethod } from "@/domain/types";

export default function PengaturanPembayaran() {
  const { v, set, bar } = useSettingsForm("payment");
  return (
    <Page wide={false} className="gap-0">
      <PageHeader title="Pembayaran" description="Metode pembayaran pelanggan, syarat pengiriman foto, dan aturan honor freelancer." />
      <div className="mt-4">
        <SettingRow title="Metode pembayaran" desc="QRIS & Virtual Account diverifikasi otomatis lewat webhook; transfer bank perlu verifikasi manual"><Combobox multiple aria-label="Metode pembayaran" value={v.methods} onChange={(x) => set("methods", x as TxMethod[])} options={["QRIS", "Virtual Account", "Transfer bank"].map((m) => ({ value: m, label: m }))} /></SettingRow>
        <SettingRow title="Foto hanya dikirim bila lunas" desc="Transisi ke “Foto dikirim” ditolak bila pelanggan belum lunas"><Switch aria-label="Kirim foto bila lunas" checked={v.deliveryRequiresPaid} onCheckedChange={(x) => set("deliveryRequiresPaid", x)} /></SettingRow>
        <SettingRow title="Honor siap dibayar setelah foto dikirim"><Switch aria-label="Honor setelah dikirim" checked={v.earningRequiresDelivered} onCheckedChange={(x) => set("earningRequiresDelivered", x)} /></SettingRow>
        <SettingRow title="Honor siap dibayar setelah pelanggan lunas"><Switch aria-label="Honor setelah lunas" checked={v.earningRequiresPaid} onCheckedChange={(x) => set("earningRequiresPaid", x)} /></SettingRow>
        <SettingRow title="Jadwal payout"><Combobox aria-label="Jadwal payout" value={v.payoutSchedule} onChange={(x) => set("payoutSchedule", x as typeof v.payoutSchedule)} options={["Mingguan", "Dua mingguan", "Bulanan"].map((m) => ({ value: m, label: m }))} className="w-56" /></SettingRow>
        <SettingRow title="Sumber dana payout" desc="Nomor rekening lengkap tidak disimpan di dashboard"><Input aria-label="Sumber dana payout" value={v.payoutAccount} onChange={(e) => set("payoutAccount", e.target.value)} /></SettingRow>
        <SettingRow title="Kebijakan refund"><Textarea aria-label="Kebijakan refund" value={v.refundPolicy} onChange={(e) => set("refundPolicy", e.target.value)} /></SettingRow>
      </div>
      {bar}
    </Page>
  );
}
