"use client";
/**
 * Identitas freelancer di portal. Belum ada autentikasi di simulasi, jadi "login" dipilih dari daftar
 * (disimpan di localStorage). Di produksi diganti sesi login freelancer; semua data tetap difilter per freelancer.
 */
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { getDB, getIndex } from "@/data/store";

const KEY = "portal-freelancer";
const Ctx = React.createContext<{ fid: string; setFid: (id: string) => void }>({ fid: "", setFid: () => {} });
export const usePortal = () => React.useContext(Ctx);

/** Freelancer bawaan untuk demo: yang punya paling banyak hal untuk ditindaklanjuti. */
function defaultFreelancer() {
  const db = getDB(), ix = getIndex();
  let best = db.freelancers[0]!.id, score = -1;
  for (const f of db.freelancers) {
    if (!f.active) continue;
    const as = ix.assignmentsByFreelancer.get(f.id) ?? [];
    const sc = as.filter((a) => a.status === "offered").length * 5 + as.filter((a) => a.status === "accepted").length + db.earnings.filter((e) => e.freelancerId === f.id && e.status === "eligible").length;
    if (sc > score) { score = sc; best = f.id; }
  }
  return best;
}

export function PortalProvider({ children }: { children: React.ReactNode }) {
  const sp = useSearchParams();
  const [fid, setFidState] = React.useState("");
  React.useEffect(() => {
    const fromUrl = sp.get("as");
    let id = fromUrl && getIndex().fl.get(fromUrl) ? fromUrl : "";
    if (!id) try { const v = localStorage.getItem(KEY); if (v && getIndex().fl.get(v)) id = v; } catch {}
    setFidState(id || defaultFreelancer());
  }, [sp]);
  const setFid = (id: string) => { setFidState(id); try { localStorage.setItem(KEY, id); } catch {} };
  React.useEffect(() => { if (fid) try { localStorage.setItem(KEY, fid); } catch {} }, [fid]);
  if (!fid) return null;
  return <Ctx.Provider value={{ fid, setFid }}>{children}</Ctx.Provider>;
}
