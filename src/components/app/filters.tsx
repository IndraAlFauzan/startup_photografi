"use client";
/** Filter wilayah global: provinsi → kota → lokasi, event, dan periode. Nilai tersimpan di URL. */
import * as React from "react";
import { RotateCcw } from "lucide-react";
import { Combobox } from "@/components/ui/combobox";
import { Button } from "@/components/ui/button";
import { useQuery } from "@/lib/query";
import { useDB } from "@/data/store";
import { TZ_LABEL } from "@/domain/types";
import type { Booking } from "@/domain/types";
import type { Index } from "@/domain/rules";

export type GeoFilter = { prov: string[]; city: string[]; loc: string[]; ev: string[] };

export function useGeoFilter(): GeoFilter & { match: (b: Booking, ix: Index) => boolean; active: boolean } {
  const { getList } = useQuery();
  const prov = getList("prov"), city = getList("city"), loc = getList("loc"), ev = getList("ev");
  const match = React.useCallback((b: Booking, ix: Index) => {
    if (loc.length && !loc.includes(b.locationId)) return false;
    if (ev.length && !(b.eventId && ev.includes(b.eventId))) return false;
    if (city.length || prov.length) {
      const r = ix.region.get(ix.loc.get(b.locationId)!.regionId)!;
      if (city.length && !city.includes(r.id)) return false;
      if (prov.length && !prov.includes(r.province)) return false;
    }
    return true;
  }, [prov.join(), city.join(), loc.join(), ev.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  return { prov, city, loc, ev, match, active: !!(prov.length || city.length || loc.length || ev.length) };
}

export function GeoFilterBar({ showEvent = true, extra }: { showEvent?: boolean; extra?: React.ReactNode }) {
  const { db } = useDB();
  const { getList, set } = useQuery();
  const prov = getList("prov"), city = getList("city"), loc = getList("loc"), ev = getList("ev");
  const provinces = Array.from(new Set(db.regions.map((r) => r.province)));
  const cities = db.regions.filter((r) => !prov.length || prov.includes(r.province));
  const locs = db.locations.filter((l) => cities.some((c) => c.id === l.regionId) && (!city.length || city.includes(l.regionId)));
  const any = prov.length || city.length || loc.length || ev.length;
  return (
    <>
      <Combobox multiple label="Provinsi" value={prov} onChange={(v) => set({ prov: v, city: null, loc: null })} options={provinces.map((p) => ({ value: p, label: p }))} size="md" className="max-w-[220px]" />
      <Combobox multiple label="Kota" value={city} onChange={(v) => set({ city: v, loc: null })} options={cities.map((c) => ({ value: c.id, label: c.city, hint: TZ_LABEL[c.tz], group: c.province }))} className="max-w-[220px]" />
      <Combobox multiple label="Lokasi" value={loc} onChange={(v) => set({ loc: v })} options={locs.map((l) => ({ value: l.id, label: l.name, group: db.regions.find((r) => r.id === l.regionId)!.city }))} className="max-w-[240px]" contentClassName="min-w-[320px]" />
      {showEvent ? <Combobox multiple label="Event" value={ev} onChange={(v) => set({ ev: v })} options={db.events.map((e) => ({ value: e.id, label: e.name, hint: e.status }))} className="max-w-[220px]" contentClassName="min-w-[340px]" /> : null}
      {extra}
      {any ? <Button variant="ghost" onClick={() => set({ prov: null, city: null, loc: null, ev: null })}><RotateCcw />Reset wilayah</Button> : null}
    </>
  );
}
