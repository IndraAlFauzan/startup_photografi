"use client";
import * as React from "react";
import { MobileBar, Sidebar } from "./sidebar";
import { BookingDrawerProvider } from "./booking-drawer";
import { hydrate } from "@/data/store";

/** Tata letak "inset": sidebar di latar abu-abu, konten di panel ber-border. Dirender di browser karena datanya simulasi lokal. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => { void hydrate().finally(() => setMounted(true)); }, []);
  if (!mounted)
    return <div className="grid min-h-dvh place-items-center bg-sunken text-sm text-ink-muted" role="status">Memuat data operasional…</div>;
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
