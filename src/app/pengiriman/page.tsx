"use client";
import * as React from "react";
import { toast } from "sonner";
import { Check, Send, X, Copy, RefreshCw } from "lucide-react";
import { Page, PageHeader, Toolbar, SearchInput } from "@/components/app/page";
import { GeoFilterBar, useGeoFilter } from "@/components/app/filters";
import { BookingRef } from "@/components/app/bits";
import { BookingTable } from "@/components/app/booking-table";
import { StatusDialog } from "@/components/app/booking-dialogs";
import { BulkBar } from "@/components/app/views";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tabs, TabList, TabPanel } from "@/components/ui/tabs";
import { useDB, useNow } from "@/data/store";
import { canTransition, outstanding } from "@/domain/rules";
import { regenerateTracking, revokeTracking } from "@/data/actions";
import { useQuery, useQueryText } from "@/lib/query";
import type { Booking } from "@/domain/types";
import { rupiah, relative } from "@/lib/format";
import { cn } from "@/lib/utils";

function Check3({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs",
        ok ? "text-success-fg" : "font-medium text-danger-fg",
      )}>
      {ok ? <Check className="size-3" /> : <X className="size-3" />}
      {label}
    </span>
  );
}

export default function Pengiriman() {
  const { db, ix } = useDB();
  const t = useNow();
  const q = useQuery();
  const tab = q.get("tab", "siap");
  const [text, setText] = useQueryText("q");
  const geo = useGeoFilter();
  const [sel, setSel] = React.useState<Set<string>>(new Set());
  const [dlg, setDlg] = React.useState(false);
  const sl = (q.get("q") || "").toLowerCase();
  const match = (b: Booking) =>
    geo.match(b, ix) &&
    (!sl ||
      b.id.toLowerCase().includes(sl) ||
      ix.customer.get(b.customerId)!.name.toLowerCase().includes(sl));
  const ready = db.bookings.filter(
    (b) => !b.exception && b.status === "editing_done" && match(b),
  );
  const sent = db.bookings.filter(
    (b) => !b.exception && b.status === "delivered" && match(b),
  );
  return (
    <Page>
      <PageHeader
        title="Pengiriman Foto"
        description="Foto dikirim setelah editing selesai, folder siap, dan — sesuai kebijakan tenant — pelanggan sudah lunas. Pelanggan mengakses hasil lewat link tracking privat.">
        <Toolbar>
          <SearchInput
            value={text}
            onChange={setText}
            placeholder="Cari ID atau pelanggan"
          />
          <GeoFilterBar showEvent={false} />
        </Toolbar>
      </PageHeader>
      <Tabs
        value={tab}
        onValueChange={(v) => q.set({ tab: v === "siap" ? null : v })}>
        <TabList
          variant="underline"
          items={[
            { value: "siap", label: "Siap dikirim", count: ready.length },
            { value: "terkirim", label: "Sudah dikirim", count: sent.length },
            { value: "tracking", label: "Link tracking" },
          ]}
        />
        <TabPanel
          value="siap"
          className="mt-4 flex flex-col gap-2 outline-none">
          <BulkBar count={sel.size} onClear={() => setSel(new Set())}>
            <Button size="sm" variant="primary" onClick={() => setDlg(true)}>
              <Send />
              Kirim foto
            </Button>
          </BulkBar>
          <DataTable<Booking>
            label="Siap dikirim"
            rows={ready}
            getId={(b) => b.id}
            selection={sel}
            onSelectionChange={setSel}
            initialSort={{ id: "bk", dir: "asc" }}
            columns={[
              {
                id: "bk",
                header: "Booking",
                cell: (b) => <BookingRef id={b.id} />,
                sort: (b) => b.id,
                hideable: false,
              },
              {
                id: "c",
                header: "Pelanggan",
                cell: (b) => ix.customer.get(b.customerId)!.name,
              },
              {
                id: "f",
                header: "Hasil edit",
                align: "right",
                cell: (b) => b.editedFiles,
              },
              {
                id: "chk",
                header: "Syarat pengiriman",
                cell: (b) => {
                  const f = ix.folder.get(b.id);
                  return (
                    <span className="flex flex-wrap gap-3">
                      <Check3
                        ok={b.payment === "paid"}
                        label={
                          b.payment === "paid"
                            ? "Lunas"
                            : `Sisa ${rupiah(outstanding(ix, b))}`
                        }
                      />
                      <Check3
                        ok={
                          !!f &&
                          f.status !== "failed" &&
                          f.status !== "permission"
                        }
                        label="Folder & akses"
                      />
                      <Check3 ok={b.editedFiles > 0} label="File hasil" />
                    </span>
                  );
                },
              },
              {
                id: "act",
                header: "",
                hideable: false,
                cell: (b) => {
                  const c = canTransition(db, ix, b, "delivered", t);
                  return c.ok ? (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setSel(new Set([b.id]));
                        setDlg(true);
                      }}>
                      <Send />
                      Kirim
                    </Button>
                  ) : (
                    <span className="text-xs text-ink-muted">{c.reason}</span>
                  );
                },
              },
            ]}
          />
          <StatusDialog
            ids={Array.from(sel)}
            initial="delivered"
            open={dlg}
            onOpenChange={(o) => {
              setDlg(o);
              if (!o) setSel(new Set());
            }}
          />
        </TabPanel>
        <TabPanel value="terkirim" className="mt-4 outline-none">
          <BookingTable
            rows={sent}
            label="Sudah dikirim"
            initialSort={{ id: "session", dir: "desc" }}
            bulk={["tag"]}
            cols={[
              "id",
              "customer",
              "package",
              "location",
              "session",
              "editor",
              "files",
              "status",
            ]}
            exportName="foto-terkirim"
          />
        </TabPanel>
        <TabPanel value="tracking" className="mt-4 outline-none">
          <DataTable<Booking>
            label="Link tracking"
            rows={db.bookings.filter(
              (b) =>
                !b.exception &&
                match(b) &&
                Date.parse(b.start) > t - 45 * 86_400_000,
            )}
            getId={(b) => b.id}
            initialSort={{ id: "bk", dir: "desc" }}
            columns={[
              {
                id: "bk",
                header: "Booking",
                cell: (b) => <BookingRef id={b.id} />,
                sort: (b) => b.id,
                hideable: false,
              },
              {
                id: "c",
                header: "Pelanggan",
                cell: (b) => ix.customer.get(b.customerId)!.name,
              },
              {
                id: "tok",
                header: "Token",
                cell: (b) =>
                  b.trackingRevoked ? (
                    <StatusBadge tone="danger">Dicabut</StatusBadge>
                  ) : (
                    <span className="font-mono text-2xs text-ink-muted">
                      /t/{b.trackingToken.slice(0, 6)}••••••
                    </span>
                  ),
              },
              {
                id: "last",
                header: "Pesan terakhir",
                cell: (b) => {
                  const m = db.messages.find((x) => x.bookingId === b.id);
                  return m ? (
                    <span className="text-ink-muted">
                      {m.event} · {relative(m.at, t)}
                    </span>
                  ) : (
                    "—"
                  );
                },
              },
              {
                id: "act",
                header: "",
                hideable: false,
                cell: (b) => (
                  <span className="flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={b.trackingRevoked}
                      onClick={() =>
                        void navigator.clipboard
                          ?.writeText(
                            `https://${db.settings.business.domain}/t/${b.trackingToken}`,
                          )
                          .then(() => toast.success("Link disalin"))
                      }>
                      <Copy />
                      Salin
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        toast.success(regenerateTracking(b.id).message)
                      }>
                      <RefreshCw />
                      Buat ulang
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={b.trackingRevoked}
                      onClick={() =>
                        toast.success(revokeTracking(b.id).message)
                      }>
                      Cabut
                    </Button>
                  </span>
                ),
              },
            ]}
          />
        </TabPanel>
      </Tabs>
    </Page>
  );
}
