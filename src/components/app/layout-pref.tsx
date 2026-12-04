"use client";
import * as React from "react";

export type NavLayout = "sidebar" | "topnav";
type Ctx = { layout: NavLayout; setLayout: (l: NavLayout) => void; collapsed: boolean; toggleCollapsed: () => void };
const LayoutCtx = React.createContext<Ctx>({ layout: "sidebar", setLayout: () => {}, collapsed: false, toggleCollapsed: () => {} });

/** Pilihan tata letak navigasi (sidebar / menu atas) dan status sidebar diciutkan, disimpan per browser. */
export function LayoutProvider({ children }: { children: React.ReactNode }) {
  const [layout, setLayoutState] = React.useState<NavLayout>("sidebar");
  const [collapsed, setCollapsed] = React.useState(false);

  React.useEffect(() => {
    try {
      const l = localStorage.getItem("rana-nav");
      if (l === "sidebar" || l === "topnav") setLayoutState(l);
      setCollapsed(localStorage.getItem("rana-nav-collapsed") === "1");
    } catch {}
  }, []);

  const setLayout = React.useCallback((l: NavLayout) => {
    setLayoutState(l);
    try { localStorage.setItem("rana-nav", l); } catch {}
  }, []);

  const toggleCollapsed = React.useCallback(() => {
    setCollapsed((c) => {
      try { localStorage.setItem("rana-nav-collapsed", c ? "0" : "1"); } catch {}
      return !c;
    });
  }, []);

  // [ menciutkan / membuka sidebar
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "[" || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement)?.closest("input, textarea, [contenteditable=true]")) return;
      toggleCollapsed();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleCollapsed]);

  return <LayoutCtx.Provider value={{ layout, setLayout, collapsed, toggleCollapsed }}>{children}</LayoutCtx.Provider>;
}

export const useLayoutPref = () => React.useContext(LayoutCtx);
