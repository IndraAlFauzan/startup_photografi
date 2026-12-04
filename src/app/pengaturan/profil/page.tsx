"use client";
import { Page, PageHeader } from "@/components/app/page";
import { useSettingsForm, SettingRow } from "@/components/app/settings-form";
import { Input, Textarea } from "@/components/ui/field";

export default function Profil() {
  const { v, set, bar } = useSettingsForm("business");
  return (
    <Page wide={false} className="gap-0">
      <PageHeader title="Profil Bisnis" description="Identitas yang muncul di invoice, pesan WhatsApp ({bisnis}), dan website booking." />
      <div className="mt-4">
        <SettingRow title="Nama bisnis" desc="Nama tampilan"><Input aria-label="Nama bisnis" value={v.name} onChange={(e) => set("name", e.target.value)} /></SettingRow>
        <SettingRow title="Nama badan usaha" desc="Muncul di invoice"><Input aria-label="Nama badan usaha" value={v.legalName} onChange={(e) => set("legalName", e.target.value)} /></SettingRow>
        <SettingRow title="Kontak"><Input aria-label="Telepon" value={v.phone} onChange={(e) => set("phone", e.target.value)} /><Input aria-label="Email" value={v.email} onChange={(e) => set("email", e.target.value)} /></SettingRow>
        <SettingRow title="Alamat"><Textarea aria-label="Alamat" value={v.address} onChange={(e) => set("address", e.target.value)} /></SettingRow>
        <SettingRow title="NPWP" desc="Disimpan di profil, tidak ditulis ke log"><Input aria-label="NPWP" value={v.npwp} onChange={(e) => set("npwp", e.target.value)} /></SettingRow>
        <SettingRow title="Domain website"><Input aria-label="Domain" value={v.domain} onChange={(e) => set("domain", e.target.value)} /></SettingRow>
        <SettingRow title="Warna aksen website"><div className="flex items-center gap-2"><input type="color" aria-label="Warna aksen" value={v.accent} onChange={(e) => set("accent", e.target.value)} className="h-control-md w-12 cursor-pointer rounded-md border border-line-strong" /><Input aria-label="Kode warna" value={v.accent} onChange={(e) => set("accent", e.target.value)} className="w-32 font-mono" /></div></SettingRow>
      </div>
      {bar}
    </Page>
  );
}
