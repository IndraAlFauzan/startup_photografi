"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as D from "@radix-ui/react-dialog";
import { ChevronDown, ChevronsUpDown, ExternalLink, FlaskConical, LogOut, Menu, Moon, PanelLeft, PanelLeftClose, PanelLeftOpen, RotateCcw, Search, Sun } from "lucide-react";
import { Kbd } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Tooltip } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Avatar } from "@/components/ui/misc";
import { NAV, isActive, type NavItem } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { useCommandMenu } from "./command-menu";
import { useLayoutPref } from "./layout-pref";
import { useTheme } from "./theme";
import { useDB, useDerived, resetSimulation, now } from "@/data/store";
import { bookingConflicts, acceptedPhotographer } from "@/domain/rules";
import { toast } from "sonner";

const activeBg = "bg-[color-mix(in_srgb,var(--ink)_7%,transparent)]";
const hoverBg = "hover:bg-[color-mix(in_srgb,var(--ink)_5%,transparent)]";

/** Angka perhatian per menu (hanya yang perlu tindakan). */
export function useNavBadges() {
  return useDerived((db, ix) => {
    const t = now();
    const upcoming = db.bookings.filter((b) => !b.exception && b.status === "scheduled" && Date.parse(b.start) > t);
    const soon = upcoming.filter((b) => Date.parse(b.start) - t < 7 * 86_400_000);
    const unassigned = soon.filter((b) => !acceptedPhotographer(ix, b.id)).length;
    const conflict = soon.filter((b) => bookingConflicts(db, ix, b).some((c) => c.kind === "overlap")).length;
    const editingLate = db.bookings.filter((b) => !b.exception && (b.status === "editing" || b.status === "editing_queue") && b.editingDue && Date.parse(b.editingDue) < t).length;
    const verify = db.transactions.filter((x) => x.status === "processing").length;
    const msgFailed = db.messages.filter((m) => m.status === "failed").length;
    const folder = db.folders.filter((f) => f.status === "failed" || f.status === "permission").length;
    const inbox = db.conversations.filter((c) => c.status !== "handled").length;
    const notif = db.notifications.filter((n) => !n.read).length;
    const late = db.reservations.filter((r) => r.status === "late_payment").length;
    const action = (unassigned ? 1 : 0) + (conflict ? 1 : 0) + (verify ? 1 : 0) + (msgFailed ? 1 : 0) + (folder ? 1 : 0) + (late ? 1 : 0) + (editingLate ? 1 : 0);
    return { unassigned, conflict, editingLate, verify, msgFailed, folder, inbox, notif, action } as Record<string, number>;
  });
}

function NavLink({ item, collapsed, count, onNavigate }: { item: NavItem; collapsed: boolean; count?: number; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = isActive(pathname, item.href);
  const link = (
    <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined}
      className={cn("group/nav relative flex h-control-sm items-center gap-2.5 rounded-md text-sm font-medium text-ink-muted outline-none transition-colors duration-instant ease-standard focus-visible:shadow-[inset_0_0_0_2px_var(--focus-ring)]", hoverBg, "hover:text-ink",
        collapsed ? "w-control-md justify-center" : "px-2", active && cn(activeBg, "text-ink"))}>
      <item.icon className={cn("size-4 shrink-0", active ? "text-accent" : "text-ink-subtle group-hover/nav:text-ink-muted")} aria-hidden />
      {collapsed ? null : <span className="flex-1 truncate">{item.label}</span>}
      {count && !collapsed ? <span className="tabular grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[color-mix(in_srgb,var(--ink)_9%,transparent)] px-1.5 text-2xs font-semibold text-ink">{count > 99 ? "99+" : count}</span> : null}
      {count && collapsed ? <span className="absolute right-1 top-1 size-1.5 rounded-full bg-danger-fg" aria-hidden /> : null}
      {count ? <span className="sr-only">, {count} perlu tindakan</span> : null}
    </Link>
  );
  return collapsed ? <Tooltip content={item.label} shortcut={count ? String(count) : undefined} side="right">{link}</Tooltip> : link;
}

function Group({ title, items, collapsed, badges, onNavigate }: { title: string; items: NavItem[]; collapsed: boolean; badges: Record<string, number>; onNavigate?: () => void }) {
  const pathname = usePathname();
  const hasActive = items.some((i) => isActive(pathname, i.href));
  const [open, setOpen] = React.useState(true);
  React.useEffect(() => { try { const v = localStorage.getItem("nav-g:" + title); if (v === "0" && !hasActive) setOpen(false); } catch {} }, [title, hasActive]);
  const id = React.useId();
  if (collapsed) return <div className="flex flex-col items-center gap-0.5 border-t border-line pt-2">{items.map((it) => <NavLink key={it.href} item={it} collapsed count={it.badge ? badges[it.badge] : undefined} onNavigate={onNavigate} />)}</div>;
  const total = items.reduce((s, i) => s + (i.badge ? badges[i.badge] ?? 0 : 0), 0);
  return (
    <div className="flex flex-col gap-0.5">
      <button type="button" aria-expanded={open} aria-controls={id}
        onClick={() => setOpen((o) => { try { localStorage.setItem("nav-g:" + title, o ? "0" : "1"); } catch {} return !o; })}
        className="group/g flex h-6 items-center gap-1 rounded-sm px-2 text-2xs font-medium text-ink-subtle transition-colors duration-instant hover:text-ink-muted">
        <span className="flex-1 text-left">{title}</span>
        {!open && total ? <span className="tabular text-2xs text-ink-muted">{total}</span> : null}
        <ChevronDown className={cn("size-3 transition-transform duration-fast", !open && "-rotate-90")} aria-hidden />
      </button>
      <div id={id} hidden={!open} className="flex flex-col gap-0.5">
        {items.map((it) => <NavLink key={it.href} item={it} collapsed={false} count={it.badge ? badges[it.badge] : undefined} onNavigate={onNavigate} />)}
      </div>
    </div>
  );
}

export function SidebarContent({ collapsed = false, onNavigate, mobile }: { collapsed?: boolean; onNavigate?: () => void; mobile?: boolean }) {
  const { open } = useCommandMenu();
  const { theme, toggle } = useTheme();
  const { toggleCollapsed } = useLayoutPref();
  const badges = useNavBadges();
  const { db } = useDB();
  const biz = db.settings.business;
  return (
    <div className={cn("flex h-full flex-col gap-3 py-2", collapsed ? "items-center px-2" : "px-3")}>
      <div className={cn("flex items-center gap-1", collapsed && "flex-col gap-2")}>
        <DropdownMenu>
          <DropdownMenuTrigger aria-label="Menu bisnis"
            className={cn("flex h-control-md min-w-0 items-center gap-2 rounded-md text-left outline-none transition-colors duration-instant focus-visible:shadow-[inset_0_0_0_2px_var(--focus-ring)]", hoverBg, collapsed ? "w-control-md justify-center" : "flex-1 px-2")}>
            <span className="grid size-5 shrink-0 place-items-center rounded-sm bg-accent text-2xs font-semibold text-accent-on">{biz.name[0]}</span>
            {collapsed ? null : <span className="flex-1 truncate text-sm font-semibold tracking-[-0.006em]">{biz.name}</span>}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-[260px]">
            <DropdownMenuLabel>{biz.domain}</DropdownMenuLabel>
            <DropdownMenuItem icon={<ExternalLink />} onSelect={() => window.open(`https://${biz.domain}`, "_blank", "noopener")}>Buka website booking</DropdownMenuItem>
            <DropdownMenuItem icon={<ExternalLink />} onSelect={() => window.open("/portal", "_blank", "noopener")}>Buka Portal Freelancer</DropdownMenuItem>
            <DropdownMenuItem icon={<RotateCcw />} onSelect={() => { resetSimulation(); toast.success("Data simulasi dikembalikan ke kondisi awal"); }}>Reset data simulasi</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {mobile ? null : collapsed ? <IconButton icon={<PanelLeftOpen />} label="Lebarkan sidebar" shortcut="[" onClick={toggleCollapsed} /> : <IconButton icon={<PanelLeftClose />} label="Ciutkan sidebar" shortcut="[" onClick={toggleCollapsed} />}
      </div>

      {collapsed ? <IconButton icon={<Search />} label="Cari" shortcut="⌘K" onClick={open} /> : (
        <button type="button" onClick={() => { onNavigate?.(); open(); }}
          className="flex h-control-sm min-w-0 items-center gap-2 rounded-md border border-line bg-surface pl-2 pr-1 text-sm text-ink-subtle shadow-button transition-colors duration-instant hover:border-line-strong">
          <Search className="size-3.5 shrink-0" aria-hidden />
          <span className="flex-1 truncate text-left">Cari booking, pelanggan, menu…</span>
          <Kbd>⌘K</Kbd>
        </button>
      )}

      <nav aria-label="Navigasi utama" className={cn("-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 pb-2", collapsed && "items-center gap-2")}>
        {NAV.map((g) => <Group key={g.title} title={g.title} items={g.items} collapsed={collapsed} badges={badges} onNavigate={onNavigate} />)}
      </nav>

      <div className={cn("flex flex-col gap-1 border-t border-line pt-2", collapsed && "items-center")}>
        {!collapsed ? (
          <Tooltip content="Integrasi memakai adapter simulasi: tidak ada WhatsApp, pembayaran, Drive atau transfer sungguhan." side="top">
            <Link href="/pengaturan/integrasi" onClick={onNavigate} className="flex items-center gap-2 rounded-md bg-warning-bg px-2 py-1.5 text-xs font-medium text-warning-fg">
              <FlaskConical className="size-3.5" aria-hidden /> Mode simulasi
            </Link>
          </Tooltip>
        ) : <Tooltip content="Mode simulasi" side="right"><Link href="/pengaturan/integrasi" aria-label="Mode simulasi" className="grid size-control-sm place-items-center rounded-md bg-warning-bg text-warning-fg"><FlaskConical className="size-3.5" /></Link></Tooltip>}
        <DropdownMenu>
          <DropdownMenuTrigger aria-label="Akun"
            className={cn("flex items-center gap-2.5 rounded-md text-left outline-none transition-colors duration-instant focus-visible:shadow-[inset_0_0_0_2px_var(--focus-ring)]", hoverBg, collapsed ? "size-control-md justify-center" : "h-10 px-2")}>
            <Avatar name="Indra Al Fauzan" size={24} />
            {collapsed ? null : (<><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium leading-4">Indra Al Fauzan</span><span className="block truncate text-2xs text-ink-muted">Tenant Owner</span></span><ChevronsUpDown className="size-3.5 shrink-0 text-ink-subtle" aria-hidden /></>)}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side={collapsed ? "right" : "top"} className="min-w-[240px]">
            <DropdownMenuLabel>indra@indraalfauzan.com</DropdownMenuLabel>
            <DropdownMenuItem icon={theme === "light" ? <Moon /> : <Sun />} onSelect={toggle}>{theme === "light" ? "Tema gelap" : "Tema terang"}</DropdownMenuItem>
            {!mobile ? <DropdownMenuItem icon={<PanelLeft />} shortcut="[" onSelect={toggleCollapsed}>{collapsed ? "Lebarkan sidebar" : "Ciutkan sidebar"}</DropdownMenuItem> : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem icon={<LogOut />} disabled>Keluar (belum ada autentikasi di simulasi)</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

export function Sidebar() {
  const { collapsed } = useLayoutPref();
  return (
    <aside className={cn("sticky top-0 hidden h-dvh shrink-0 transition-[width] duration-slow ease-out md:block", collapsed ? "w-[60px]" : "w-[264px]")}>
      <SidebarContent collapsed={collapsed} />
    </aside>
  );
}

export function MobileBar() {
  const [open, setOpen] = React.useState(false);
  const { open: openCmd } = useCommandMenu();
  const pathname = usePathname();
  const { db } = useDB();
  const current = NAV.flatMap((g) => g.items).find((i) => isActive(pathname, i.href));
  return (
    <div className="sticky top-0 z-40 flex h-nav items-center gap-2 border-b border-line bg-surface px-2 md:hidden">
      <D.Root open={open} onOpenChange={setOpen}>
        <D.Trigger asChild><IconButton label="Buka menu" icon={<Menu />} /></D.Trigger>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-[60] bg-overlay data-[state=open]:animate-fade-in" />
          <D.Content className="fixed inset-y-0 left-0 z-[60] w-[288px] max-w-[85vw] bg-sunken shadow-overlay data-[state=open]:animate-[drawer-in_240ms_var(--ease-out)] outline-none" aria-describedby={undefined}>
            <D.Title className="sr-only">Menu</D.Title>
            <SidebarContent mobile onNavigate={() => setOpen(false)} />
          </D.Content>
        </D.Portal>
      </D.Root>
      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{current?.label ?? db.settings.business.name}</span>
      <IconButton label="Cari" icon={<Search />} onClick={openCmd} />
    </div>
  );
}
