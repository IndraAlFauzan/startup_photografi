"use client";
import * as React from "react";
import { toast } from "sonner";
import { Page, PageHeader } from "@/components/app/page";
import { SimTag } from "@/components/app/bits";
import { Sheet } from "@/components/app/sheet";
import { Switch } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Callout } from "@/components/ui/callout";
import { Tabs, TabList, TabPanel } from "@/components/ui/tabs";
import { useDB } from "@/data/store";
import { updateAutomation, previewTemplate, VARIABLES } from "@/data/actions";
import type { AutomationRule } from "@/domain/types";

/** Notifikasi berbasis event: pesan terkirim otomatis saat event terjadi — tidak ada pemilihan template per kiriman. */
export default function Otomatisasi() {
  const { db } = useDB();
  const [edit, setEdit] = React.useState<string | null>(null);
  const rule = edit ? db.automations.find((r) => r.id === edit) : undefined;
  const sentCount = (r: AutomationRule) => db.messages.filter((m) => m.event === r.label).length;
  const list = (aud: "customer" | "freelancer") => (
    <ul className="overflow-hidden rounded-lg border border-line">
      {db.automations.filter((r) => r.audience === aud).map((r) => (
        <li key={r.id} className="flex items-center gap-4 border-b border-line px-4 py-3 last:border-b-0">
          <Switch checked={r.enabled} aria-label={`Aktifkan ${r.label}`} onCheckedChange={(v) => { const x = updateAutomation(r.id, { enabled: v }); toast.success(v ? `“${r.label}” aktif` : `“${r.label}” dinonaktifkan`, { description: x.message }); }} />
          <button type="button" onClick={() => setEdit(r.id)} className="min-w-0 flex-1 text-left">
            <span className="block text-sm font-medium">{r.label}</span>
            <span className="block truncate text-xs text-ink-muted">{r.body.replace(/\n+/g, " ")}</span>
          </button>
          <span className="hidden text-xs text-ink-muted sm:block">Template: <span className="font-mono">{r.template}</span></span>
          <span className="tabular w-20 text-right text-xs text-ink-muted">{sentCount(r)} terkirim</span>
          <Button size="sm" variant="ghost" onClick={() => setEdit(r.id)}>Ubah</Button>
        </li>
      ))}
    </ul>
  );
  return (
    <Page wide={false}>
      <PageHeader title="Otomatisasi WhatsApp" description="Setiap pesan dipicu oleh kejadian di sistem (booking terkonfirmasi, status berubah, honor dibayar, …). Pesan memakai kunci idempotensi sehingga tidak terkirim dua kali." actions={<SimTag />} />
      <Callout tone="warning" title="Adapter simulasi">Belum ada kredensial WhatsApp Business Platform. Pesan tercatat di Riwayat Pesan dengan status dari simulator — tidak ada pesan sungguhan yang dikirim.</Callout>
      <Tabs defaultValue="customer">
        <TabList variant="underline" items={[{ value: "customer", label: "Untuk pelanggan", count: db.automations.filter((r) => r.audience === "customer").length }, { value: "freelancer", label: "Untuk freelancer", count: db.automations.filter((r) => r.audience === "freelancer").length }]} />
        <TabPanel value="customer" className="mt-4 outline-none">{list("customer")}</TabPanel>
        <TabPanel value="freelancer" className="mt-4 outline-none">{list("freelancer")}</TabPanel>
      </Tabs>
      {rule ? <RuleSheet rule={rule} onClose={() => setEdit(null)} /> : null}
    </Page>
  );
}

function RuleSheet({ rule, onClose }: { rule: AutomationRule; onClose: () => void }) {
  const [body, setBody] = React.useState(rule.body);
  const ref = React.useRef<HTMLTextAreaElement>(null);
  React.useEffect(() => setBody(rule.body), [rule.id, rule.body]);
  const insert = (v: string) => { const el = ref.current; const pos = el?.selectionStart ?? body.length; setBody(body.slice(0, pos) + `{${v}}` + body.slice(pos)); requestAnimationFrame(() => el?.focus()); };
  return (
    <Sheet open onClose={onClose} title={rule.label} sub={`Dipicu event: ${rule.event} · ${rule.audience === "customer" ? "pelanggan" : "freelancer"}`} width={640}>
      <div className="flex flex-col gap-4">
        <div><label htmlFor="body" className="text-xs font-medium">Isi pesan</label><Textarea id="body" ref={ref} value={body} onChange={(e) => setBody(e.target.value)} className="mt-1.5 min-h-40 font-mono text-xs" /></div>
        <div><div className="mb-1.5 text-xs font-medium text-ink-muted">Sisipkan variabel</div><div className="flex flex-wrap gap-1">{VARIABLES.map((v) => <button key={v} type="button" onClick={() => insert(v)} className="rounded-sm border border-line px-1.5 py-0.5 font-mono text-2xs text-ink-muted hover:border-line-strong hover:text-ink">{`{${v}}`}</button>)}</div></div>
        <div><div className="mb-1.5 text-xs font-medium text-ink-muted">Pratinjau dengan data booking nyata</div><div className="whitespace-pre-line rounded-lg bg-[#e7f6e7] px-3 py-2 text-sm text-[#0b3d0b] dark:bg-success-bg dark:text-success-fg">{previewTemplate(body)}</div></div>
        <p className="text-xs text-ink-muted">Perubahan isi harus sesuai template <span className="font-mono">{rule.template}</span> yang disetujui Meta saat integrasi sungguhan aktif.</p>
        <div className="flex gap-2"><Button variant="primary" disabled={body === rule.body} onClick={() => { const r = updateAutomation(rule.id, { body }); r.ok ? (toast.success(r.message), onClose()) : toast.error(r.message); }}>Simpan</Button><Button variant="ghost" onClick={() => setBody(rule.body)}>Kembalikan</Button></div>
      </div>
    </Sheet>
  );
}
