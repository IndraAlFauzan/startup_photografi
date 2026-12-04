"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Send, StickyNote } from "lucide-react";
import { SearchInput } from "@/components/app/page";
import { ViewChips } from "@/components/app/views";
import { openBooking } from "@/components/app/booking-drawer";
import { WorkStatus, PayStatus, SessionTime, SimTag } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import { Textarea, Input } from "@/components/ui/field";
import { Combobox } from "@/components/ui/combobox";
import { Avatar } from "@/components/ui/misc";
import { useDB, useNow } from "@/data/store";
import { replyConversation, setConversationStatus, addConversationNote } from "@/data/actions";
import { useQuery } from "@/lib/query";
import { relative, dateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ConvStatus } from "@/domain/types";

const QUICK = ["Baik kak, sudah kami cek. Status terbaru bisa dilihat di halaman tracking ya.", "Titik temu ada di lobi utama, fotografer akan menghubungi 15 menit sebelum sesi.", "Bukti transfer sudah kami terima dan sedang diverifikasi, maksimal 1×24 jam."];

/** Inbox 3 panel: daftar percakapan · isi percakapan · konteks pelanggan & booking. */
export default function Inbox() {
  const { db, ix } = useDB();
  const t = useNow();
  const q = useQuery();
  const view = q.get("view", "open");
  const [s, setS] = React.useState("");
  const custParam = q.get("customer");
  const list = db.conversations.filter((c) => (view === "open" ? c.status !== "handled" : view === "all" ? true : c.status === view) && (!s || ix.customer.get(c.customerId)?.name.toLowerCase().includes(s.toLowerCase())));
  const id = q.get("id") ?? (custParam ? db.conversations.find((c) => c.customerId === custParam)?.id : undefined) ?? null;
  const conv = id ? db.conversations.find((c) => c.id === id) : undefined;
  const [reply, setReply] = React.useState("");
  const [note, setNote] = React.useState("");
  React.useEffect(() => { if (conv && conv.status === "unread") setConversationStatus(conv.id, "needs_reply"); setReply(""); }, [conv?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = conv ? ix.customer.get(conv.customerId) : undefined;
  const bookings = c ? (ix.bookingsByCustomer.get(c.id) ?? []).slice().sort((a, b) => b.start.localeCompare(a.start)) : [];
  const send = () => { if (!conv) return; const r = replyConversation(conv.id, reply); r.ok ? (toast.success(r.message), setReply("")) : toast.error(r.message); };
  return (
    <main className="grid h-[calc(100dvh-52px)] grid-cols-1 md:h-[calc(100dvh-16px)] md:grid-cols-[320px_1fr] xl:grid-cols-[320px_1fr_320px]">
      <aside className={cn("flex min-h-0 flex-col border-r border-line", conv && "hidden md:flex")}>
        <div className="flex flex-col gap-3 border-b border-line p-4">
          <div className="flex items-center justify-between"><h1 className="text-lg font-semibold">Customer Inbox</h1><SimTag /></div>
          <SearchInput value={s} onChange={setS} placeholder="Cari pelanggan" className="min-w-0" />
          <ViewChips value={view} onChange={(v) => q.set({ view: v === "open" ? null : v })} views={[{ id: "open", label: "Perlu dibalas", count: db.conversations.filter((x) => x.status !== "handled").length, tone: "warning" }, { id: "unread", label: "Belum dibaca", count: db.conversations.filter((x) => x.status === "unread").length }, { id: "handled", label: "Selesai" }, { id: "all", label: "Semua" }]} />
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto" aria-label="Percakapan">
          {list.length === 0 ? <li className="px-4 py-10 text-center text-sm text-ink-muted">Tidak ada percakapan.</li> : list.map((x) => { const cu = ix.customer.get(x.customerId)!; const last = x.messages.at(-1)!; return (
            <li key={x.id}><button type="button" onClick={() => q.set({ id: x.id, customer: null })} aria-current={x.id === id || undefined}
              className={cn("flex w-full gap-3 border-b border-line px-4 py-3 text-left hover:bg-sunken", x.id === id && "bg-info-bg hover:bg-info-bg")}>
              <Avatar name={cu.name} size={28} />
              <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className={cn("truncate text-sm", x.status === "unread" ? "font-semibold" : "font-medium")}>{cu.name}</span><span className="ml-auto shrink-0 text-2xs text-ink-subtle">{relative(x.lastAt, t)}</span></span>
                <span className="block truncate text-xs text-ink-muted">{last.from === "admin" ? "Anda: " : ""}{last.text}</span></span>
              {x.status === "unread" ? <span className="mt-1.5 size-2 shrink-0 rounded-full bg-info-fg" aria-label="Belum dibaca" /> : null}
            </button></li>
          ); })}
        </ul>
      </aside>

      <section className={cn("flex min-h-0 flex-col", !conv && "hidden md:flex")}>
        {conv && c ? (<>
          <header className="flex items-center gap-3 border-b border-line px-4 py-3">
            <Button size="sm" variant="ghost" className="md:hidden" onClick={() => q.set({ id: null })}><ArrowLeft />Kembali</Button>
            <div className="min-w-0 flex-1"><div className="truncate font-semibold">{c.name}</div><div className="text-xs text-ink-muted">{c.phone} · WhatsApp</div></div>
            <Combobox size="sm" value={conv.status} onChange={(v) => setConversationStatus(conv.id, v as ConvStatus)} aria-label="Status percakapan" className="w-40" options={[{ value: "unread", label: "Belum dibaca" }, { value: "needs_reply", label: "Perlu dibalas" }, { value: "handled", label: "Selesai" }]} />
          </header>
          <ol className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-sunken/40 px-4 py-4">
            {conv.messages.map((m) => (
              <li key={m.id} className={cn("max-w-[78%] rounded-lg px-3 py-2 text-sm", m.from === "customer" ? "self-start bg-surface shadow-button" : m.from === "admin" ? "self-end bg-accent text-accent-on" : "self-center bg-neutral-bg text-xs text-ink-muted")}>
                <p className="whitespace-pre-line">{m.text}</p>
                <p className={cn("mt-1 text-2xs", m.from === "admin" ? "text-accent-on/70" : "text-ink-subtle")}>{dateTime(m.at)} WIB{m.from === "admin" && m.status ? ` · ${m.status === "queued" ? "mengantre" : m.status === "failed" ? "gagal" : "terkirim"}` : ""}</p>
              </li>
            ))}
            {conv.internalNotes.map((n) => <li key={n.id} className="self-center rounded-md bg-warning-bg px-3 py-1.5 text-xs text-warning-fg"><StickyNote className="mr-1 inline size-3" />Catatan internal: {n.text} — {n.by}</li>)}
          </ol>
          <div className="flex flex-col gap-2 border-t border-line p-3">
            <div className="flex flex-wrap gap-1">{QUICK.map((x) => <button key={x} type="button" onClick={() => setReply(x)} className="max-w-[240px] truncate rounded-md border border-line px-2 py-1 text-xs text-ink-muted hover:border-line-strong hover:text-ink">{x}</button>)}</div>
            <Textarea value={reply} onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send(); }} placeholder="Tulis balasan… (Ctrl/⌘ + Enter untuk kirim)" aria-label="Balasan" className="min-h-16" />
            <div className="flex items-center gap-2"><span className="text-xs text-ink-muted">Dikirim lewat adapter WhatsApp simulasi.</span><Button variant="primary" className="ml-auto" disabled={!reply.trim()} onClick={send}><Send />Kirim</Button></div>
          </div>
        </>) : <div className="grid flex-1 place-items-center text-sm text-ink-muted">Pilih percakapan di sebelah kiri.</div>}
      </section>

      <aside className="hidden min-h-0 flex-col gap-4 overflow-y-auto border-l border-line p-4 xl:flex">
        {c ? (<>
          <div><div className="text-xs font-medium text-ink-muted">Pelanggan</div><Link href={`/pelanggan?id=${c.id}`} className="font-semibold hover:underline">{c.name}</Link><div className="text-sm text-ink-muted">{c.email || "tanpa email"} · {ix.region.get(c.regionId)!.city}</div></div>
          <div className="flex flex-col gap-2"><div className="text-xs font-medium text-ink-muted">Booking ({bookings.length})</div>
            {bookings.map((b) => <button key={b.id} type="button" onClick={() => openBooking(b.id)} className="rounded-md border border-line p-2.5 text-left text-sm hover:bg-sunken"><div className="flex items-center gap-2"><span className="font-mono text-xs font-medium">{b.id}</span><span className="ml-auto"><WorkStatus b={b} /></span></div><div className="truncate">{ix.pkg.get(b.packageId)!.name}</div><div className="text-xs"><SessionTime b={b} /></div><div className="mt-1"><PayStatus b={b} /></div></button>)}
          </div>
          <div className="flex flex-col gap-2"><div className="text-xs font-medium text-ink-muted">Catatan internal</div><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tidak terkirim ke pelanggan" aria-label="Catatan internal" /><Button size="sm" disabled={!note.trim()} onClick={() => { addConversationNote(conv!.id, note); setNote(""); toast.success("Catatan disimpan"); }}>Simpan catatan</Button></div>
        </>) : null}
      </aside>
    </main>
  );
}
