"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Briefcase, CalendarDays, FlaskConical, Home, Moon, Sun, UserRound, Wallet, Wand2 } from "lucide-react";
import { Combobox } from "@/components/ui/combobox";
import { IconButton } from "@/components/ui/icon-button";
import { Avatar } from "@/components/ui/misc";
import { useTheme } from "@/components/app/theme";
import { useDB, now } from "@/data/store";
import { editorOf } from "@/domain/rules";
import { cn } from "@/lib/utils";
import { PortalProvider, usePortal } from "./portal-context";

const NAV = [
  { href: "/portal", label: "Beranda", icon: Home },
  { href: "/portal/pekerjaan", label: "Pekerjaan", icon: Briefcase, badge: "offers" },
  { href: "/portal/jadwal", label: "Jadwal", icon: CalendarDays },
  { href: "/portal/editing", label: "Editing", icon: Wand2, badge: "late" },
  { href: "/portal/honor", label: "Honor", icon: Wallet },
] as const;
const MORE = [{ href: "/portal/notifikasi", label: "Notifikasi", icon: Bell }, { href: "/portal/profil", label: "Profil", icon: UserRound }];
const active = (p: string, h: string) => (h === "/portal" ? p === "/portal" : p.startsWith(h));

function useBadges(fid: string) {
  const { db, ix } = useDB();
  return React.useMemo(() => {
    const t = now();
    const offers = db.assignments.filter((a) => a.freelancerId === fid && a.status === "offered" && Date.parse(a.respondBy) > t).length;
    const late = db.bookings.filter((b) => !b.exception && (b.status === "editing" || b.status === "editing_queue") && b.editingDue && Date.parse(b.editingDue) < t && editorOf(ix, b.id)?.freelancerId === fid).length;
    return { offers, late } as Record<string, number>;
  }, [db, ix, fid]);
}

function Inner({ children }: { children: React.ReactNode }) {
  const { fid, setFid } = usePortal();
  const { db, ix } = useDB();
  const pathname = usePathname();
  const { theme, toggle } = useTheme();
  const f = ix.fl.get(fid)!;
  const badges = useBadges(fid);
  return (
    <div className="min-h-dvh bg-sunken">
      <header className="sticky top-0 z-40 border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-[1040px] items-center gap-3 px-4">
          <span className="grid size-7 place-items-center rounded-md bg-accent text-xs font-semibold text-accent-on">{db.settings.business.name[0]}</span>
          <div className="min-w-0 flex-1 leading-tight"><div className="truncate text-sm font-semibold">Portal Freelancer</div><div className="truncate text-2xs text-ink-muted">{db.settings.business.name}</div></div>
          <nav aria-label="Menu portal" className="hidden items-center gap-1 md:flex">
            {[...NAV, ...MORE].map((n) => (
              <Link key={n.href} href={n.href} aria-current={active(pathname, n.href) ? "page" : undefined}
                className={cn("relative flex h-control-sm items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-ink-muted hover:bg-sunken hover:text-ink", active(pathname, n.href) && "bg-sunken text-ink")}>
                <n.icon className="size-4" aria-hidden />{n.label}
                {"badge" in n && badges[n.badge] ? <span className="tabular grid h-4 min-w-4 place-items-center rounded-full bg-danger-fg px-1 text-2xs font-semibold text-white">{badges[n.badge]}</span> : null}
              </Link>
            ))}
          </nav>
          <IconButton label={theme === "light" ? "Tema gelap" : "Tema terang"} icon={theme === "light" ? <Moon /> : <Sun />} onClick={toggle} />
          <Link href="/portal/profil" aria-label="Profil" className="md:hidden"><Avatar name={f.name} size={28} /></Link>
        </div>
        <div className="border-t border-line bg-warning-bg">
          <div className="mx-auto flex max-w-[1040px] flex-wrap items-center gap-2 px-4 py-1.5 text-xs text-warning-fg">
            <FlaskConical className="size-3.5" aria-hidden />
            <span className="font-medium">Simulasi login</span>
            <span className="hidden sm:inline">— belum ada autentikasi; pilih freelancer untuk melihat portal sebagai dia.</span>
            <Combobox size="sm" value={fid} onChange={setFid} aria-label="Masuk sebagai freelancer" className="ml-auto h-6 w-[200px] max-w-[55vw] bg-surface" searchPlaceholder="Cari freelancer…"
              options={db.freelancers.filter((x) => x.active).map((x) => ({ value: x.id, label: x.name, group: ix.region.get(x.regionId)!.city }))} />
            <Link href="/" className="font-medium underline">Ke admin</Link>
          </div>
        </div>
      </header>
      <main className="mx-auto min-w-0 max-w-[1040px] overflow-x-hidden px-4 pb-28 pt-5 md:overflow-visible md:pb-12">{children}</main>
      <nav aria-label="Menu portal" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} aria-current={active(pathname, n.href) ? "page" : undefined}
            className={cn("relative flex flex-col items-center gap-0.5 py-2 text-2xs font-medium text-ink-muted", active(pathname, n.href) && "text-accent")}>
            <n.icon className="size-5" aria-hidden />{n.label}
            {"badge" in n && badges[n.badge] ? <span className="tabular absolute right-[calc(50%-20px)] top-1 grid h-4 min-w-4 place-items-center rounded-full bg-danger-fg px-1 text-2xs font-semibold text-white">{badges[n.badge]}</span> : null}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function PortalShell({ children }: { children: React.ReactNode }) {
  return <PortalProvider><Inner>{children}</Inner></PortalProvider>;
}
