"use client";
import * as React from "react";
import { MobileBar, Sidebar } from "./sidebar";
import { BookingDrawerProvider } from "./booking-drawer";
import { hydrate } from "@/data/store";
import { usePathname } from "next/navigation";
import { PortalShell } from "@/components/portal/portal-shell";
import { SiteShell } from "@/components/site/site-shell";

/** Tata letak "inset": sidebar di latar abu-abu, konten di panel ber-border. Dirender di browser karena datanya simulasi lokal. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = React.useState(false);
  const pathname = usePathname();
  React.useEffect(() => { void hydrate().finally(() => setMounted(true)); }, []);
  if (!mounted)
    return <div className="grid min-h-dvh place-items-center bg-sunken text-sm text-ink-muted" role="status">Memuat data operasional…</div>;
  // Portal freelancer memakai data yang sama, tetapi shell terpisah (tanpa navigasi admin).
  if (pathname.startsWith("/portal")) return <PortalShell>{children}</PortalShell>;
  // Website publik & halaman tracking pelanggan.
  if (pathname.startsWith("/site") || pathname.startsWith("/t/")) return <SiteShell>{children}</SiteShell>;
  return (
    <BookingDrawerProvider>
      <div className="flex min-h-dvh bg-sunken">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col md:py-2 md:pr-2">
          <MobileBar />
          <div className="min-h-0 flex-1 bg-surface md:overflow-hidden md:rounded-lg md:border md:border-line md:shadow-button">
            <div id="main-scroll" className="md:h-[calc(100dvh-16px)] md:overflow-y-auto">{children}</div>
          </div>
        </div>
      </div>
    </BookingDrawerProvider>
  );
}
