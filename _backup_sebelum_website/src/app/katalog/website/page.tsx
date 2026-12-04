"use client";
import * as React from "react";
import { toast } from "sonner";
import { ExternalLink } from "lucide-react";
import { Page, PageHeader } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Switch } from "@/components/ui/checkbox";
import { useDB } from "@/data/store";
import { saveSettings } from "@/data/actions";
import { rupiah } from "@/lib/format";

export default function Website() {
  const { db } = useDB();
  const [w, setW] = React.useState(db.settings.website);
  const biz = db.settings.business;
  const dirty = JSON.stringify(w) !== JSON.stringify(db.settings.website);
  const pkgs = db.packages.filter((p) => p.active && !p.eventId).slice(0, 3);
  const cities = db.regions.filter((r) => r.active).length;
  return (
    <Page>
      <PageHeader
        title="Website"
        description={`Konten halaman booking publik di ${biz.domain}. Paket, lokasi, dan portfolio diambil langsung dari katalog.`}
        actions={
          <Button
            variant="ghost"
            onClick={() =>
              window.open(`https://${biz.domain}`, "_blank", "noopener")
            }>
            <ExternalLink />
            Buka website
          </Button>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="flex flex-col gap-4">
          <Field label="Judul utama">
            {(p) => (
              <Input
                {...p}
                value={w.headline}
                onChange={(e) => setW({ ...w, headline: e.target.value })}
              />
            )}
          </Field>
          <Field label="Subjudul">
            {(p) => (
              <Textarea
                {...p}
                value={w.subheadline}
                onChange={(e) => setW({ ...w, subheadline: e.target.value })}
              />
            )}
          </Field>
          <Field label="Tentang kami">
            {(p) => (
              <Textarea
                {...p}
                value={w.about}
                onChange={(e) => setW({ ...w, about: e.target.value })}
              />
            )}
          </Field>
          <Field label="Teks tombol utama">
            {(p) => (
              <Input
                {...p}
                value={w.cta}
                onChange={(e) => setW({ ...w, cta: e.target.value })}
              />
            )}
          </Field>
          <Field label="Kebijakan singkat di checkout">
            {(p) => (
              <Input
                {...p}
                value={w.policy}
                onChange={(e) => setW({ ...w, policy: e.target.value })}
              />
            )}
          </Field>
          <label className="flex items-center justify-between text-sm">
            Tampilkan harga paket
            <Switch
              checked={w.showPrices}
              onCheckedChange={(v) => setW({ ...w, showPrices: v })}
            />
          </label>
          <div className="flex gap-2">
            <Button
              variant="primary"
              disabled={!dirty}
              onClick={() => {
                const r = saveSettings("website", w);
                r.ok
                  ? toast.success("Konten website disimpan")
                  : toast.error(r.message);
              }}>
              Simpan
            </Button>
            <Button
              variant="ghost"
              disabled={!dirty}
              onClick={() => setW(db.settings.website)}>
              Batalkan perubahan
            </Button>
          </div>
        </div>
        <div
          className="overflow-hidden rounded-xl border border-line"
          aria-label="Pratinjau website">
          <div className="flex items-center gap-1.5 border-b border-line bg-sunken px-3 py-2">
            <span className="size-2 rounded-full bg-line-strong" />
            <span className="size-2 rounded-full bg-line-strong" />
            <span className="size-2 rounded-full bg-line-strong" />
            <span className="ml-2 font-mono text-2xs text-ink-muted">
              {biz.domain}
            </span>
          </div>
          <div className="flex flex-col gap-4 bg-surface p-6">
            <div
              className="text-xs font-semibold"
              style={{ color: biz.accent }}>
              {biz.name}
            </div>
            <h2 className="text-2xl font-semibold leading-tight">
              {w.headline}
            </h2>
            <p className="text-sm text-ink-muted">{w.subheadline}</p>
            <span
              className="inline-flex w-fit rounded-md px-3 py-2 text-sm font-medium text-white"
              style={{ background: biz.accent }}>
              {w.cta}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {pkgs.map((p) => (
                <div
                  key={p.id}
                  className="rounded-md border border-line p-2 text-xs">
                  <div className="font-medium">{p.name}</div>
                  {w.showPrices ? (
                    <div className="text-ink-muted">
                      mulai{" "}
                      {rupiah(Math.min(...p.locations.map((l) => l.price)))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
            <p className="text-xs text-ink-muted">
              {w.about} Tersedia di {cities} kota.
            </p>
            <p className="rounded-md bg-sunken px-3 py-2 text-xs">{w.policy}</p>
          </div>
        </div>
      </div>
    </Page>
  );
}
