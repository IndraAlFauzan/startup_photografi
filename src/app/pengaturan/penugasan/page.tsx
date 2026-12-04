"use client";
import { Page, PageHeader } from "@/components/app/page";
import { useSettingsForm, SettingRow } from "@/components/app/settings-form";
import { Input } from "@/components/ui/field";
import { Switch } from "@/components/ui/checkbox";
import { RadioGroup, RadioItem } from "@/components/ui/radio";

export default function AturanPenugasan() {
  const { v, set, bar } = useSettingsForm("assignment");
  const num = (k: "travelBufferSameCityMin" | "travelBufferOtherCityMin" | "acceptDeadlineHours" | "escalateBeforeHours", unit: string, label: string) => <div className="flex items-center gap-2"><Input aria-label={label} inputMode="numeric" className="w-24" value={v[k]} onChange={(e) => set(k, Number(e.target.value.replace(/\D/g, "")) || 0)} /><span className="text-sm text-ink-muted">{unit}</span></div>;
  return (
    <Page wide={false} className="gap-0">
      <PageHeader title="Aturan Penugasan" description="Mengatur cara sistem memilih fotografer dan mendeteksi konflik jadwal lintas lokasi." />
      <div className="mt-4">
        <SettingRow title="Mode penugasan" desc="Otomatis: sistem langsung menawarkan ke kandidat terbaik. Rekomendasi: admin memilih dari daftar yang sudah diurutkan.">
          <RadioGroup value={v.mode} onValueChange={(x) => set("mode", x as "auto" | "recommend")} aria-label="Mode penugasan">
            <RadioItem value="recommend" label="Rekomendasi (admin memilih)" />
            <RadioItem value="auto" label="Otomatis" />
          </RadioGroup>
        </SettingRow>
        <SettingRow title="Jeda perjalanan — kota sama" desc="Antara dua sesi berbeda lokasi di kota yang sama">{num("travelBufferSameCityMin", "menit", "Jeda kota sama")}</SettingRow>
        <SettingRow title="Jeda perjalanan — beda kota">{num("travelBufferOtherCityMin", "menit", "Jeda beda kota")}</SettingRow>
        <SettingRow title="Batas respons freelancer" desc="Penawaran kedaluwarsa bila belum diterima">{num("acceptDeadlineHours", "jam", "Batas respons")}</SettingRow>
        <SettingRow title="Eskalasi ke admin" desc="Bila sesi tanpa fotografer kurang dari">{num("escalateBeforeHours", "jam sebelum sesi", "Eskalasi")}</SettingRow>
        <SettingRow title="Fotografer otomatis menjadi editor" desc="Editing bisa dialihkan per booking"><Switch checked={v.photographerIsEditor} onCheckedChange={(x) => set("photographerIsEditor", x)} aria-label="Fotografer jadi editor" /></SettingRow>
        <SettingRow title="Hanya freelancer dengan cakupan kota tersebut" desc="Matikan untuk mengizinkan penugasan lintas kota (tetap dengan jeda perjalanan)"><Switch checked={v.respectCoverage} onCheckedChange={(x) => set("respectCoverage", x)} aria-label="Hormati cakupan wilayah" /></SettingRow>
      </div>
      {bar}
    </Page>
  );
}
