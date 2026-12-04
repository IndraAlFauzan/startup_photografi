"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import * as D from "@radix-ui/react-dialog";
import { CalendarDays, Search, User, UserRoundCog } from "lucide-react";
import { ALL_NAV } from "@/lib/nav";
import { getDB, getIndex } from "@/data/store";
import { openBooking } from "./booking-drawer";

const CmdCtx = React.createContext<{ open: () => void }>({ open: () => {} });
export const useCommandMenu = () => React.useContext(CmdCtx);

const itemClass = "flex h-control-md cursor-pointer select-none items-center gap-2.5 rounded-sm px-2 text-sm text-ink outline-none data-[selected=true]:bg-sunken [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-ink-muted";
const groupClass = "[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-2xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-ink-subtle";

/** ⌘K / Ctrl+K: cari Booking ID, pelanggan, freelancer, atau pindah ke salah satu dari 45 halaman. */
export function CommandMenuProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const router = useRouter();
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  React.useEffect(() => { if (!open) setQ(""); }, [open]);
  const go = (href: string) => { setOpen(false); router.push(href); };
  const ql = q.trim().toLowerCase();
  const results = React.useMemo(() => {
    if (!open) return { pages: [], bookings: [], customers: [], freelancers: [] };
    const db = getDB(), ix = getIndex();
    const pages = ALL_NAV.filter((n) => !ql || (n.label + " " + n.group).toLowerCase().includes(ql)).slice(0, ql ? 8 : 12);
    if (ql.length < 2) return { pages, bookings: [], customers: [], freelancers: [] };
    const bookings = db.bookings.filter((b) => b.id.toLowerCase().includes(ql) || ix.customer.get(b.customerId)!.name.toLowerCase().includes(ql)).slice(0, 8);
    const customers = db.customers.filter((c) => c.name.toLowerCase().includes(ql) || c.phone.includes(ql)).slice(0, 5);
    const freelancers = db.freelancers.filter((f) => f.name.toLowerCase().includes(ql)).slice(0, 5);
    return { pages, bookings, customers, freelancers };
  }, [ql, open]);
  return (
    <CmdCtx.Provider value={{ open: () => setOpen(true) }}>
      {children}
      <D.Root open={open} onOpenChange={setOpen}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-[60] bg-overlay data-[state=open]:animate-fade-in" />
          <D.Content aria-describedby={undefined} className="fixed left-1/2 top-[14vh] z-[60] w-[calc(100vw-32px)] max-w-[600px] -translate-x-1/2 overflow-hidden rounded-xl bg-surface shadow-overlay data-[state=open]:animate-pop-in">
            <D.Title className="sr-only">Cari dan pindah halaman</D.Title>
            <Command loop shouldFilter={false} label="Cari">
              <div className="flex h-12 items-center gap-2.5 border-b border-line px-4">
                <Search className="size-4 text-ink-subtle" aria-hidden />
                <Command.Input value={q} onValueChange={setQ} autoFocus placeholder="Booking ID, nama pelanggan, freelancer, atau halaman…" className="h-full flex-1 bg-transparent text-md outline-none placeholder:text-ink-subtle" />
              </div>
              <Command.List className="max-h-[400px] overflow-auto p-1">
                <Command.Empty className="px-3 py-8 text-center text-sm text-ink-muted">Tidak ada yang cocok.</Command.Empty>
                {results.bookings.length ? (
                  <Command.Group heading="Booking" className={groupClass}>
                    {results.bookings.map((b) => (
                      <Command.Item key={b.id} value={"b" + b.id} className={itemClass} onSelect={() => { setOpen(false); openBooking(b.id); }}>
                        <CalendarDays /><span className="font-mono text-xs font-medium">{b.id}</span><span className="truncate">{getIndex().customer.get(b.customerId)!.name}</span>
                        <span className="ml-auto truncate text-xs text-ink-subtle">{getIndex().loc.get(b.locationId)!.name}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                ) : null}
                {results.customers.length ? (
                  <Command.Group heading="Pelanggan" className={groupClass}>
                    {results.customers.map((c) => <Command.Item key={c.id} value={"c" + c.id} className={itemClass} onSelect={() => go(`/pelanggan?id=${c.id}`)}><User />{c.name}<span className="ml-auto text-xs text-ink-subtle">{c.phone}</span></Command.Item>)}
                  </Command.Group>
                ) : null}
                {results.freelancers.length ? (
                  <Command.Group heading="Freelancer" className={groupClass}>
                    {results.freelancers.map((f) => <Command.Item key={f.id} value={"f" + f.id} className={itemClass} onSelect={() => go(`/freelancer?id=${f.id}`)}><UserRoundCog />{f.name}<span className="ml-auto text-xs text-ink-subtle">{getIndex().region.get(f.regionId)!.city}</span></Command.Item>)}
                  </Command.Group>
                ) : null}
                {results.pages.length ? (
                  <Command.Group heading="Halaman" className={groupClass}>
                    {results.pages.map((n) => <Command.Item key={n.href} value={"p" + n.href} className={itemClass} onSelect={() => go(n.href)}><n.icon />{n.label}<span className="ml-auto text-xs text-ink-subtle">{n.group}</span></Command.Item>)}
                  </Command.Group>
                ) : null}
              </Command.List>
            </Command>
          </D.Content>
        </D.Portal>
      </D.Root>
    </CmdCtx.Provider>
  );
}
