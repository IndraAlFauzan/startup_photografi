"use client";
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** State yang disimpan di URL agar daftar terfilter bisa dibagikan dan indikator bisa menautkan ke filter. */
export function useQuery() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const get = React.useCallback((k: string, d = "") => sp.get(k) ?? d, [sp]);
  const getList = React.useCallback((k: string) => (sp.get(k) ? sp.get(k)!.split(",").filter(Boolean) : []), [sp]);
  const set = React.useCallback((patch: Record<string, string | string[] | null | undefined>) => {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      const val = Array.isArray(v) ? v.join(",") : v;
      if (!val) p.delete(k); else p.set(k, val);
    }
    const s = p.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  }, [sp, router, pathname]);
  return { get, getList, set, params: sp };
}

/** Input teks yang tersinkron ke URL dengan jeda. */
export function useQueryText(key: string) {
  const { get, set } = useQuery();
  const [v, setV] = React.useState(get(key));
  const t = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const onChange = (x: string) => { setV(x); if (t.current) clearTimeout(t.current); t.current = setTimeout(() => set({ [key]: x }), 250); };
  return [v, onChange, get(key)] as const;
}
