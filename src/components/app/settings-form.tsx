"use client";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { saveSettings } from "@/data/actions";
import type { Settings } from "@/domain/types";
import { useDB } from "@/data/store";

/** Form pengaturan dengan draf lokal, tombol simpan aktif hanya bila ada perubahan. */
export function useSettingsForm<K extends keyof Settings>(section: K) {
  const { db } = useDB();
  const saved = db.settings[section];
  const [v, setV] = React.useState<Settings[K]>(saved);
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);
  const set = <F extends keyof Settings[K]>(k: F, val: Settings[K][F]) => setV((x) => ({ ...x, [k]: val }));
  const bar = (
    <div className="sticky bottom-0 z-10 -mx-4 flex items-center gap-2 border-t border-line bg-surface px-4 py-3 md:-mx-6 md:px-6">
      <span className="text-xs text-ink-muted">{dirty ? "Ada perubahan yang belum disimpan" : "Semua perubahan tersimpan"}</span>
      <Button variant="ghost" className="ml-auto" disabled={!dirty} onClick={() => setV(saved)}>Batalkan</Button>
      <Button variant="primary" disabled={!dirty} onClick={() => { const r = saveSettings(section, v); r.ok ? toast.success(r.message) : toast.error(r.message); }}>Simpan perubahan</Button>
    </div>
  );
  return { v, set, bar };
}

export function SettingRow({ title, desc, children }: { title: string; desc?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid gap-3 border-b border-line py-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:gap-8">
      <div><div className="text-sm font-medium">{title}</div>{desc ? <p className="mt-0.5 text-xs text-ink-muted">{desc}</p> : null}</div>
      <div className="flex min-w-0 flex-col gap-2">{children}</div>
    </div>
  );
}
