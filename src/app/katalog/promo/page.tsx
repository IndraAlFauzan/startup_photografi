"use client";
import * as React from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Page, PageHeader } from "@/components/app/page";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { Switch } from "@/components/ui/checkbox";
import { StatusBadge } from "@/components/ui/status-badge";
import { useDB, useNow } from "@/data/store";
import { savePromo } from "@/data/actions";
import type { Promo } from "@/domain/types";
import { rupiah, dateLabel, ymdIn } from "@/lib/format";

export default function PromoPage() {
  const { db } = useDB();
  const t = useNow();
  const [edit, setEdit] = React.useState<Promo | null>(null);
  const today = ymdIn(t, "Asia/Jakarta");
  const state = (p: Promo) =>
    (!p.active
      ? ["Nonaktif", "neutral"]
      : p.used >= p.limit
        ? ["Kuota habis", "warning"]
        : p.end < today
          ? ["Berakhir", "neutral"]
          : p.start > today
            ? ["Terjadwal", "info"]
            : ["Berjalan", "success"]) as [
      string,
      "neutral" | "warning" | "info" | "success",
    ];
  return (
    <Page wide={false}>
      <PageHeader
        title="Promo"
        description="Kode diskon dengan periode, kuota, minimum transaksi, serta batasan paket/lokasi/event. Diskon tersimpan di snapshot harga booking."
        actions={
          <Button
            variant="primary"
            onClick={() =>
              setEdit({
                id: `pr-${db.promos.length + 1}`,
                code: "",
                type: "percent",
                value: 10,
                start: today,
                end: today,
                limit: 100,
                used: 0,
                minTotal: 0,
                locationIds: [],
                packageIds: [],
                active: true,
              })
            }>
            <Plus />
            Buat promo
          </Button>
        }
      />
      <DataTable<Promo>
        label="Promo"
        rows={db.promos}
        getId={(p) => p.id}
        onRowClick={(p) => setEdit({ ...p })}
        columns={[
          {
            id: "c",
            header: "Kode",
            cell: (p) => (
              <span className="font-mono text-xs font-semibold">{p.code}</span>
            ),
            hideable: false,
          },
          {
            id: "v",
            header: "Diskon",
            cell: (p) =>
              p.type === "percent" ? `${p.value}%` : rupiah(p.value),
          },
          {
            id: "per",
            header: "Periode",
            cell: (p) =>
              `${dateLabel(p.start + "T05:00:00Z")} – ${dateLabel(p.end + "T05:00:00Z")}`,
            sort: (p) => p.start,
          },
          {
            id: "u",
            header: "Terpakai",
            cell: (p) => (
              <span className="flex items-center gap-2">
                <span className="h-1.5 w-20 overflow-hidden rounded-full bg-sunken">
                  <span
                    className="block h-full bg-accent"
                    style={{
                      width: `${Math.min(100, (p.used / p.limit) * 100)}%`,
                    }}
                  />
                </span>
                <span className="tabular text-xs">
                  {p.used}/{p.limit}
                </span>
              </span>
            ),
          },
          {
            id: "min",
            header: "Min. transaksi",
            align: "right",
            cell: (p) => (p.minTotal ? rupiah(p.minTotal) : "—"),
          },
          {
            id: "sc",
            header: "Cakupan",
            cell: (p) => (
              <span className="text-ink-muted">
                {p.packageIds.length
                  ? `${p.packageIds.length} paket`
                  : "Semua paket"}{" "}
                ·{" "}
                {p.locationIds.length
                  ? `${p.locationIds.length} lokasi`
                  : "semua lokasi"}
              </span>
            ),
          },
          {
            id: "s",
            header: "Status",
            cell: (p) => {
              const [l, tn] = state(p);
              return <StatusBadge tone={tn}>{l}</StatusBadge>;
            },
          },
        ]}
      />
      {edit ? (
        <Dialog open onOpenChange={(o) => !o && setEdit(null)}>
          <DialogContent
            size="md"
            title={edit.code || "Promo baru"}
            footer={
              <>
                <Button variant="ghost" onClick={() => setEdit(null)}>
                  Batal
                </Button>
                <Button
                  variant="primary"
                  onClick={() => {
                    const r = savePromo(edit);
                    r.ok
                      ? (toast.success(r.message), setEdit(null))
                      : toast.error(r.message);
                  }}>
                  Simpan
                </Button>
              </>
            }>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Kode" required>
                {(p) => (
                  <Input
                    {...p}
                    value={edit.code}
                    onChange={(e) =>
                      setEdit({
                        ...edit,
                        code: e.target.value
                          .toUpperCase()
                          .replace(/[^A-Z0-9]/g, ""),
                      })
                    }
                  />
                )}
              </Field>
              <Field label="Jenis">
                {(p) => (
                  <Combobox
                    {...p}
                    value={edit.type}
                    onChange={(v) =>
                      setEdit({ ...edit, type: v as Promo["type"] })
                    }
                    options={[
                      { value: "percent", label: "Persen" },
                      { value: "amount", label: "Nominal" },
                    ]}
                  />
                )}
              </Field>
              <Field
                label={edit.type === "percent" ? "Diskon (%)" : "Diskon (Rp)"}>
                {(p) => (
                  <Input
                    {...p}
                    inputMode="numeric"
                    value={edit.value || ""}
                    onChange={(e) =>
                      setEdit({
                        ...edit,
                        value: Number(e.target.value.replace(/\D/g, "")),
                      })
                    }
                  />
                )}
              </Field>
              <Field label="Min. transaksi (Rp)">
                {(p) => (
                  <Input
                    {...p}
                    inputMode="numeric"
                    value={edit.minTotal || ""}
                    onChange={(e) =>
                      setEdit({
                        ...edit,
                        minTotal: Number(e.target.value.replace(/\D/g, "")),
                      })
                    }
                  />
                )}
              </Field>
              <Field label="Mulai">
                {(p) => (
                  <Input
                    {...p}
                    type="date"
                    value={edit.start}
                    onChange={(e) =>
                      setEdit({ ...edit, start: e.target.value })
                    }
                  />
                )}
              </Field>
              <Field label="Berakhir">
                {(p) => (
                  <Input
                    {...p}
                    type="date"
                    value={edit.end}
                    onChange={(e) => setEdit({ ...edit, end: e.target.value })}
                  />
                )}
              </Field>
              <Field label="Kuota pemakaian">
                {(p) => (
                  <Input
                    {...p}
                    inputMode="numeric"
                    value={edit.limit}
                    onChange={(e) =>
                      setEdit({
                        ...edit,
                        limit: Number(e.target.value.replace(/\D/g, "")),
                      })
                    }
                  />
                )}
              </Field>
              <label className="flex items-end justify-between pb-2 text-sm">
                Aktif
                <Switch
                  checked={edit.active}
                  onCheckedChange={(v) => setEdit({ ...edit, active: v })}
                />
              </label>
              <Field
                label="Hanya paket"
                hint="Kosongkan untuk semua"
                className="col-span-2">
                {(p) => (
                  <Combobox
                    {...p}
                    multiple
                    value={edit.packageIds}
                    onChange={(v) => setEdit({ ...edit, packageIds: v })}
                    options={db.packages.map((x) => ({
                      value: x.id,
                      label: x.name,
                    }))}
                  />
                )}
              </Field>
              <Field
                label="Hanya lokasi"
                hint="Kosongkan untuk semua"
                className="col-span-2">
                {(p) => (
                  <Combobox
                    {...p}
                    multiple
                    value={edit.locationIds}
                    onChange={(v) => setEdit({ ...edit, locationIds: v })}
                    options={db.locations.map((x) => ({
                      value: x.id,
                      label: x.name,
                    }))}
                  />
                )}
              </Field>
              <Field label="Hanya event" className="col-span-2">
                {(p) => (
                  <Combobox
                    {...p}
                    value={edit.eventId}
                    clearable
                    onChange={(v) =>
                      setEdit({ ...edit, eventId: v || undefined })
                    }
                    options={db.events.map((x) => ({
                      value: x.id,
                      label: x.name,
                    }))}
                  />
                )}
              </Field>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </Page>
  );
}
